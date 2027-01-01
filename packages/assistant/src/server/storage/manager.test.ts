import { PGlite } from '@electric-sql/pglite';
import { Readable } from 'node:stream';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { storageSettings, type StorageScope } from './config';
import { STORAGE_SCHEMA, storageLedger, type StoragePool } from './ledger';
import { createStorageQuotaManager, type StorageDependencies, type StorageQuotaManager } from './manager';

const db = new PGlite();
const pool: StoragePool = {
  async connect() {
    return {
      async query(sql, values) {
        const { rows } = await db.query<Record<string, unknown>>(sql, values);
        return { rows };
      },
      release() {},
    };
  },
};
const user = { kind: 'user', id: 'a' } as const;
const guest = { kind: 'guest', id: 'a' } as const;
const mime = 'application/pdf';
const file = Buffer.from('%PDF');
const bucketLimit = 2_000_000_000;
const putObject = vi.fn(async () => {});
const getObject = vi.fn(async () => Readable.from([file]));
const removeObject = vi.fn(async () => {});
const onAlert = vi.fn<NonNullable<StorageDependencies['onAlert']>>();

class Client {
  putObject = putObject;
  getObject = getObject;
  removeObject = removeObject;
}

function settings(values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) vi.stubEnv('ASSISTANT_' + key, value);
}

function manager(overrides: Record<string, string> = {}) {
  settings(overrides);
  const store = createStorageQuotaManager({ pool, Client, onAlert });
  if (!store) throw new Error('Expected enabled storage');
  return store;
}

async function usage(store: StorageQuotaManager, scope: StorageScope = 'bucket') {
  const row = (await store.status(user)).usage.find(item => item.scope === scope);
  if (!row) throw new Error('Missing usage for ' + scope);
  return row.used;
}

beforeAll(async () => {
  await db.exec(STORAGE_SCHEMA);
}, 20_000);
afterAll(async () => { await db.close(); });

beforeEach(async () => {
  await db.exec('TRUNCATE assistant_storage_files, assistant_storage_usage');
  settings({
    STORAGE_ENABLED: 'true', STORAGE_QUOTA_ENABLED: 'true', STORAGE_UPLOADS_ENABLED: 'true',
    STORAGE_APP: 'demo', R2_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
    R2_BUCKET: 'attachments', R2_REGION: 'auto', R2_PREFIX: 'test/',
    R2_ACCESS_KEY: 'unused', R2_SECRET_KEY: 'unused',
    STORAGE_MAX_FILE_BYTES: '10000000', STORAGE_GUEST_BYTES: '10000000', STORAGE_USER_BYTES: '50000000',
    STORAGE_WARNING_PERCENT: '70', STORAGE_CRITICAL_PERCENT: '90',
    STORAGE_USER_OVERRIDES: '{}', STORAGE_PRICING: '', STORAGE_GUEST_RETENTION_DAYS: '0', STORAGE_CLEANUP_BATCH: '50',
  });
  for (const scope of ['ACCOUNT', 'BUCKET', 'APP']) {
    settings({
      [`STORAGE_${scope}_BYTES`]: String(scope === 'BUCKET' ? bucketLimit : 8_000_000_000),
      [`STORAGE_${scope}_UPLOADS`]: '500000',
      [`STORAGE_${scope}_READS`]: '5000000',
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('shared storage capacity', () => {
  it('reports shared limits without looking up or exposing a particular user', async () => {
    const store = manager();
    await store.put(user, file, mime);
    await store.put(guest, file, mime);
    const report = await store.status();
    expect(report.usage.map(row => row.scope)).toEqual(['account', 'bucket', 'app']);
    for (const row of report.usage) expect(row.used).toEqual({ bytes: 8, uploads: 2, reads: 0 });
    expect(report).toMatchObject({ warning: 70, critical: 90 });
    expect(getObject).not.toHaveBeenCalled();
  });

  it('fills exactly 2 GB across apps, prefixes and owners, then releases only the deleted bytes', async () => {
    const first = manager({ STORAGE_USER_OVERRIDES: JSON.stringify({ existing: bucketLimit }) });
    const config = storageSettings();
    if (!config) throw new Error('Missing quota configuration');
    const ledger = storageLedger(pool, config);
    const owner = ledger.identity({ kind: 'user', id: 'existing' });
    await ledger.apply(owner, { type: 'put', key: 'test/existing', bytes: bucketLimit - file.length });
    await ledger.confirm(owner, 'test/existing');
    const second = manager({ STORAGE_APP: 'another', R2_PREFIX: 'another/' });
    const key = await first.put(guest, file, mime);
    expect(putObject).toHaveBeenCalledWith('attachments', key, file, file.length, { 'Content-Type': mime });
    expect(await usage(second)).toEqual({ bytes: bucketLimit, uploads: 2, reads: 0 });
    await expect(second.put(user, Buffer.alloc(1), mime)).rejects.toMatchObject({
      code: 'quota_exceeded', scope: 'bucket', metric: 'bytes',
    });
    expect(putObject).toHaveBeenCalledTimes(1);
    expect(await usage(second, 'app')).toEqual({ bytes: 0, uploads: 0, reads: 0 });
    await first.remove(guest, key);
    expect(await usage(second)).toEqual({ bytes: bucketLimit - file.length, uploads: 2, reads: 0 });
    expect(await second.put(user, file, mime)).toMatch(/^another\//);
    expect(await usage(first)).toEqual({ bytes: bucketLimit, uploads: 3, reads: 0 });
  });

  it('reserves the last slot before the provider accepts the first upload', async () => {
    const store = manager({ STORAGE_BUCKET_BYTES: String(file.length) });
    let finish!: () => void;
    const waiting = new Promise<void>(resolve => { finish = resolve; });
    putObject.mockImplementationOnce(() => waiting);
    const first = store.put(guest, file, mime);
    try {
      await vi.waitFor(() => expect(putObject).toHaveBeenCalledOnce());
      await expect(store.put(user, file, mime)).rejects.toMatchObject({ code: 'quota_exceeded', scope: 'bucket' });
      expect(putObject).toHaveBeenCalledOnce();
    } finally {
      finish();
      await first;
    }
    expect(await usage(store)).toEqual({ bytes: file.length, uploads: 1, reads: 0 });
  });

  it('rolls back the file and every counter on a late owner refusal', async () => {
    const store = manager({ STORAGE_USER_BYTES: '0', STORAGE_USER_OVERRIDES: '{"other":4}', STORAGE_GUEST_BYTES: '0' });
    for (const actor of [guest, user]) {
      await expect(store.put(actor, file, mime)).rejects.toMatchObject({ scope: 'owner', metric: 'bytes' });
    }
    expect((await db.query('SELECT object_key FROM assistant_storage_files')).rows).toEqual([]);
    for (const row of (await store.status(user)).usage) expect(row.used).toEqual({ bytes: 0, uploads: 0, reads: 0 });
    await store.put({ kind: 'user', id: 'other' }, file, mime);
    expect(putObject).toHaveBeenCalledOnce();
  });

  it('sends one alert per threshold even when the listener fails', async () => {
    const store = manager({ STORAGE_BUCKET_BYTES: '100' });
    onAlert.mockRejectedValueOnce(new Error('offline'));
    for (const size of [69, 1, 1, 19, 10]) await store.put(user, Buffer.alloc(size), mime);
    expect(onAlert.mock.calls.map(([a]) => [a.scope, a.metric, a.level, a.used])).toEqual([
      ['bucket', 'bytes', 'warning', 70], ['bucket', 'bytes', 'critical', 90], ['bucket', 'bytes', 'full', 100],
    ]);
  });
});

describe('monthly limits and private files', () => {
  it.each(['ACCOUNT', 'BUCKET', 'APP'])('enforces %s upload and read limits before calling the provider', async scope => {
    const store = manager({ [`STORAGE_${scope}_UPLOADS`]: '1', [`STORAGE_${scope}_READS`]: '1' });
    const key = await store.put(user, file, mime);
    await store.get(user, key);
    await expect(store.get(user, key)).rejects.toMatchObject({ scope: scope.toLowerCase(), metric: 'reads' });
    await store.remove(user, key);
    await expect(store.put(guest, file, mime)).rejects.toMatchObject({ scope: scope.toLowerCase(), metric: 'uploads' });
    expect(getObject).toHaveBeenCalledOnce();
    expect(putObject).toHaveBeenCalledOnce();
    expect(await usage(store)).toEqual({ bytes: 0, uploads: 1, reads: 1 });
  });

  it('starts a new month with stored bytes intact and fresh operation counts', async () => {
    const store = manager({ STORAGE_APP_UPLOADS: '1', STORAGE_APP_READS: '1' });
    const key = await store.put(user, file, mime);
    await store.get(user, key);
    await db.exec("UPDATE assistant_storage_usage SET period = '2000-01'");
    for (const row of (await store.status(user)).usage) expect(row.used).toEqual({ bytes: file.length, uploads: 0, reads: 0 });
    await store.get(user, key);
    await store.put(user, file, mime);
    expect(await usage(store)).toEqual({ bytes: 2 * file.length, uploads: 1, reads: 1 });
  });

  it('denies another account or guest with the same ID before touching private objects', async () => {
    const store = manager();
    const key = await store.put(user, file, mime);
    for (const actor of [guest, { ...user, id: 'other' }]) {
      await expect(store.get(actor, key)).rejects.toMatchObject({ code: 'missing_file' });
      await expect(store.remove(actor, key)).rejects.toMatchObject({ code: 'missing_file' });
    }
    expect(getObject).not.toHaveBeenCalled();
    expect(removeObject).not.toHaveBeenCalled();
    expect((await usage(store)).reads).toBe(0);
    await store.remove(user, key);
    await expect(store.remove(user, key)).rejects.toMatchObject({ code: 'missing_file' });
    expect(removeObject).toHaveBeenCalledOnce();
  });
});

describe('provider failures', () => {
  it('releases a failed upload after confirmed cleanup but still counts the attempt', async () => {
    const store = manager({ STORAGE_BUCKET_BYTES: String(file.length) });
    putObject.mockRejectedValueOnce(new Error('upload timed out'));
    await expect(store.put(user, file, mime)).rejects.toMatchObject({ operation: 'upload' });
    expect(removeObject).toHaveBeenCalledWith('attachments', expect.stringMatching(/^test\//));
    expect(await usage(store)).toEqual({ bytes: 0, uploads: 1, reads: 0 });
    expect((await db.query('SELECT object_key FROM assistant_storage_files')).rows).toEqual([]);
    await store.put(user, file, mime);
    expect((await usage(store)).uploads).toBe(2);
  });

  it('keeps an unconfirmed upload private and reserved when cleanup also fails', async () => {
    const store = manager({ STORAGE_BUCKET_BYTES: String(file.length) });
    putObject.mockRejectedValueOnce(new Error('timeout'));
    removeObject.mockRejectedValueOnce(new Error('offline'));
    await expect(store.put(user, file, mime)).rejects.toMatchObject({ operation: 'upload' });
    const { rows } = await db.query<{ object_key: string; ready: boolean }>('SELECT object_key, ready FROM assistant_storage_files');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ready).toBe(false);
    await expect(store.get(user, rows[0]!.object_key)).rejects.toMatchObject({ code: 'missing_file' });
    expect(getObject).not.toHaveBeenCalled();
    await expect(store.put(guest, file, mime)).rejects.toMatchObject({ code: 'quota_exceeded' });
    expect(await usage(store)).toEqual({ bytes: file.length, uploads: 1, reads: 0 });
  });

  it('counts a failed read and only releases space on a successful delete', async () => {
    const store = manager({ STORAGE_USER_BYTES: String(file.length) });
    const key = await store.put(user, file, mime);
    getObject.mockRejectedValueOnce(new Error('offline'));
    removeObject.mockRejectedValueOnce(new Error('offline'));
    await expect(store.get(user, key)).rejects.toMatchObject({ operation: 'download', key });
    await expect(store.remove(user, key)).rejects.toMatchObject({ operation: 'delete', key });
    await expect(store.put(user, file, mime)).rejects.toMatchObject({ scope: 'owner' });
    expect(await usage(store)).toEqual({ bytes: file.length, uploads: 1, reads: 1 });
    await store.remove(user, key);
    expect(await usage(store)).toEqual({ bytes: 0, uploads: 1, reads: 1 });
  });

  it('fails closed before any upload if the database is unavailable', async () => {
    const offline = { async connect(): Promise<never> { throw new Error('database offline'); } };
    const store = createStorageQuotaManager({ pool: offline, Client });
    await expect(store!.put(guest, file, mime)).rejects.toThrow('database offline');
    expect(putObject).not.toHaveBeenCalled();
  });
});

describe('storage controls', () => {
  it('stays off without configuration and rejects invalid limits when enabled', () => {
    vi.stubEnv('ASSISTANT_STORAGE_ENABLED', undefined);
    vi.stubEnv('ASSISTANT_R2_SECRET_KEY', undefined);
    expect(createStorageQuotaManager({ pool, Client })).toBeNull();
    expect(() => manager({ STORAGE_ENABLED: 'true' })).toThrow('ASSISTANT_R2_SECRET_KEY');
    expect(() => manager({ R2_SECRET_KEY: 'unused', STORAGE_BUCKET_BYTES: '-1' })).toThrow('ASSISTANT_STORAGE_BUCKET_BYTES');
    expect(() => manager({ STORAGE_BUCKET_BYTES: '9007199254740992' })).toThrow('ASSISTANT_STORAGE_BUCKET_BYTES');
  });

  it('allows reads and removal while new uploads are paused', async () => {
    const key = await manager().put(user, file, mime);
    const store = manager({ STORAGE_UPLOADS_ENABLED: 'false' });
    await expect(store.put(user, file, mime)).rejects.toMatchObject({ code: 'uploads_paused' });
    await store.get(user, key);
    await store.remove(user, key);
    expect(await usage(store)).toEqual({ bytes: 0, uploads: 1, reads: 1 });
  });

  it('tracks usage without enforcing cumulative quotas while retaining the per-file cap', async () => {
    const store = manager({
      STORAGE_QUOTA_ENABLED: 'false', STORAGE_BUCKET_BYTES: '0', STORAGE_USER_BYTES: '0', STORAGE_MAX_FILE_BYTES: '4',
    });
    await expect(store.put(user, Buffer.alloc(5), mime)).rejects.toMatchObject({ code: 'file_size' });
    await expect(store.put(user, Buffer.alloc(0), mime)).rejects.toMatchObject({ code: 'file_size' });
    await store.put(user, file, mime);
    expect(await usage(store)).toEqual({ bytes: file.length, uploads: 1, reads: 0 });
  });

  it('continues guest expiry past a failed delete and retries only the remaining file', async () => {
    const store = manager({ STORAGE_GUEST_RETENTION_DAYS: '30' });
    const old = [await store.put(guest, file, mime), await store.put(guest, file, mime)];
    await db.exec("UPDATE assistant_storage_files SET created_at = now() - interval '60 days'");
    removeObject.mockRejectedValueOnce(new Error('unavailable'));
    await expect(store.purgeExpiredGuests()).rejects.toMatchObject({
      name: 'StorageCleanupError', removed: [expect.any(String)], failed: 1,
    });
    expect(removeObject).toHaveBeenCalledTimes(2);
    expect((await usage(store)).bytes).toBe(file.length);
    const retry = await store.purgeExpiredGuests();
    expect(retry).toEqual([removeObject.mock.calls[0]?.at(1)]);
    expect(old).toContain(retry[0]);
    expect((await usage(store)).bytes).toBe(0);
  });

  it('expires only old guest files within the configured batch size', async () => {
    const store = manager();
    const owned = await store.put(user, file, mime);
    const old = [await store.put(guest, file, mime), await store.put(guest, file, mime)];
    await db.exec("UPDATE assistant_storage_files SET created_at = now() - interval '60 days'");
    const recent = await store.put(guest, file, mime);
    expect(await store.purgeExpiredGuests()).toEqual([]);
    const cleanup = manager({ STORAGE_GUEST_RETENTION_DAYS: '30', STORAGE_CLEANUP_BATCH: '1' });
    const first = await cleanup.purgeExpiredGuests();
    expect(first).toHaveLength(1);
    expect([...first, ...await cleanup.purgeExpiredGuests()].sort()).toEqual(old.sort());
    expect(await cleanup.purgeExpiredGuests()).toEqual([]);
    await store.get(user, owned);
    await store.get(guest, recent);
    expect(removeObject).toHaveBeenCalledTimes(2);
    expect((await usage(store)).bytes).toBe(file.length * 2);
  });
});
