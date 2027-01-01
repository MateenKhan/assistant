import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { storageSettings, type StorageOwner, type StorageAlert, type StorageSettings } from './config';
import { storageLedger, type StoragePool } from './ledger';
import { estimatedCost } from './pricing';
import { StorageQuotaError } from './quota';

export interface StorageDependencies {
  pool: StoragePool;
  Client: new (options: StorageSettings['connection']) => {
    putObject(bucket: string, key: string, bytes: Buffer, size: number, metadata: Record<string, string>): Promise<unknown>;
    getObject(bucket: string, key: string): Promise<Readable>;
    removeObject(bucket: string, key: string): Promise<unknown>;
  };
  onAlert?: (alert: StorageAlert) => void | Promise<void>;
}

export class StorageProviderError extends Error {
  constructor(readonly operation: 'upload' | 'download' | 'delete' | 'confirm', readonly key: string) {
    super('Assistant storage ' + operation + ' failed');
    this.name = 'StorageProviderError';
  }
}

export class StorageCleanupError extends Error {
  constructor(readonly removed: string[], readonly failed: number) {
    super('Could not remove ' + failed + ' expired guest attachment(s)');
    this.name = 'StorageCleanupError';
  }
}

export function createStorageQuotaManager({ pool, Client, onAlert }: StorageDependencies) {
  const config = storageSettings();
  if (!config) return null;
  const ledger = storageLedger(pool, config);
  const client = new Client(config.connection);
  const { bucket, uploads, maxFile, prefix } = config;
  type Identity = ReturnType<typeof ledger.identity>;

  function notify(alerts: StorageAlert[]) {
    if (!onAlert) return;
    for (const alert of alerts) {
      void Promise.resolve().then(() => onAlert(alert)).catch(() => undefined);
    }
  }

  async function remove(owner: Identity, key: string) {
    await ledger.apply(owner, { type: 'check', key });
    try {
      await client.removeObject(bucket, key);
    } catch {
      throw new StorageProviderError('delete', key);
    }
    await ledger.apply(owner, { type: 'release', key });
  }

  async function put(actor: StorageOwner, bytes: Buffer, contentType: string) {
    if (!uploads) throw new StorageQuotaError('uploads_paused');
    if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > maxFile) throw new StorageQuotaError('file_size');
    const owner = ledger.identity(actor);
    const key = prefix + randomUUID();
    const reservation = await ledger.apply(owner, { type: 'put', key, bytes: bytes.length });
    notify(reservation.alerts);
    try {
      await client.putObject(bucket, key, bytes, bytes.length, { 'Content-Type': contentType });
    } catch {
      try {
        await client.removeObject(bucket, key);
        await ledger.apply(owner, { type: 'release', key, pending: true });
      } catch {}
      throw new StorageProviderError('upload', key);
    }
    try {
      await ledger.confirm(owner, key);
    } catch {
      throw new StorageProviderError('confirm', key);
    }
    return key;
  }

  async function get(actor: StorageOwner, key: string) {
    const reservation = await ledger.apply(ledger.identity(actor), { type: 'get', key });
    notify(reservation.alerts);
    try {
      return await client.getObject(bucket, key);
    } catch {
      throw new StorageProviderError('download', key);
    }
  }

  return {
    put,
    get,
    remove: (actor: StorageOwner, key: string) => remove(ledger.identity(actor), key),
    async status(actor?: StorageOwner) {
      const { period, usage } = await ledger.status(actor === undefined ? undefined : ledger.identity(actor));
      const account = usage.find(row => row.scope === 'account');
      const estimate = config.prices && account ? estimatedCost(config.prices, account.used) : null;
      return { period, usage, estimate, quotasEnabled: config.enforce, uploadsEnabled: config.uploads,
        warning: config.warning, critical: config.critical };
    },
    async purgeExpiredGuests() {
      const expired = await ledger.expired();
      const removed: string[] = [];
      let failed = 0;
      for (const { owner, key } of expired) {
        try {
          await remove(owner, key);
          removed.push(key);
        } catch {
          failed++;
        }
      }
      if (failed) throw new StorageCleanupError(removed, failed);
      return removed;
    },
  };
}

export type StorageQuotaManager = NonNullable<ReturnType<typeof createStorageQuotaManager>>;
