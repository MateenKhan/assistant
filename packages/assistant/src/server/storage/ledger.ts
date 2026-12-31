import { createHash } from 'node:crypto';
import type { StorageOwner, StorageScope, StorageSettings } from './config';
import { reserve, StorageQuotaError, type StorageUsage } from './quota';

export interface StoragePool {
  connect(): Promise<{
    query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
    release(destroy?: boolean): void;
  }>;
}

export const STORAGE_SCHEMA = `
CREATE TABLE IF NOT EXISTS assistant_storage_usage (
  scope_id text PRIMARY KEY,
  period text NOT NULL,
  bytes bigint NOT NULL CHECK (bytes >= 0),
  uploads bigint NOT NULL CHECK (uploads >= 0),
  reads bigint NOT NULL CHECK (reads >= 0)
);
CREATE TABLE IF NOT EXISTS assistant_storage_files (
  account text NOT NULL, bucket text NOT NULL, app text NOT NULL,
  object_key text NOT NULL, owner_id text NOT NULL, guest boolean NOT NULL,
  bytes bigint NOT NULL CHECK (bytes > 0), ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account, bucket, object_key)
);
CREATE INDEX IF NOT EXISTS assistant_storage_retention
  ON assistant_storage_files (account, bucket, app, created_at) WHERE guest AND ready;
`;

type Connection = Awaited<ReturnType<StoragePool['connect']>>;
type Identity = { id: string; guest: boolean; limit: number };
type FileOp =
  | { type: 'status' }
  | { type: 'put'; key: string; bytes: number }
  | { type: 'get' | 'check' | 'release'; key: string; pending?: boolean };

function digest(...values: string[]) {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}

function count(input: unknown) {
  const n = Number(input);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid Assistant storage counter');
  return n;
}

function scopeIds({ account, bucket, app }: StorageSettings, owner: Identity): Record<StorageScope, string> {
  return {
    account: digest('account', account),
    bucket: digest('bucket', account, bucket),
    app: digest('app', account, app),
    owner: owner.id,
  };
}

async function usageFor(db: Connection, config: StorageSettings, owner: Identity, period: string) {
  const ids = scopeIds(config, owner);
  const { rows } = await db.query('SELECT * FROM assistant_storage_usage WHERE scope_id = ANY($1::text[])', [Object.values(ids)]);
  const scopes: StorageScope[] = ['account', 'bucket', 'app', 'owner'];
  const usage: StorageUsage[] = scopes.map(scope => {
    const row = rows.find(item => item.scope_id === ids[scope]);
    return {
      scope,
      limits: scope === 'owner' ? { bytes: owner.limit } : { ...config.limits[scope] },
      used: {
        bytes: row ? count(row.bytes) : 0,
        uploads: row?.period === period ? count(row.uploads) : 0,
        reads: row?.period === period ? count(row.reads) : 0,
      },
    };
  });
  return { ids, usage };
}

async function saveUsage(db: Connection, period: string, ids: Record<StorageScope, string>, usage: StorageUsage[]) {
  const rows = usage.map(({ scope, used }) => ({ scope_id: ids[scope], ...used }));
  await db.query(`INSERT INTO assistant_storage_usage (scope_id, period, bytes, uploads, reads)
    SELECT scope_id, $1, bytes, uploads, reads FROM jsonb_to_recordset($2::jsonb)
      AS updated(scope_id text, bytes bigint, uploads bigint, reads bigint)
    ON CONFLICT (scope_id) DO UPDATE SET period = EXCLUDED.period,
      bytes = EXCLUDED.bytes, uploads = EXCLUDED.uploads, reads = EXCLUDED.reads`, [period, JSON.stringify(rows)]);
}

export function storageLedger(pool: StoragePool, config: StorageSettings) {
  const { account, bucket, app } = config;
  const context = [account, bucket, app];

  function identity({ kind, id }: StorageOwner): Identity {
    if ((kind !== 'guest' && kind !== 'user') || typeof id !== 'string' || !id.trim()) throw new Error('Invalid storage owner');
    return {
      id: digest('owner', account, app, kind, id),
      guest: kind === 'guest',
      limit: kind === 'guest' ? config.guest : config.userLimits.get(id) ?? config.user,
    };
  }

  async function transaction<T>(run: (db: Connection) => Promise<T>): Promise<T> {
    const db = await pool.connect();
    let discard = false;
    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      // Serialize reservations across all replicas and buckets. Never wait for R2 under this lock.
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['assistant-storage:' + account]);
      const result = await run(db);
      await db.query('COMMIT');
      return result;
    } catch (error) {
      try { await db.query('ROLLBACK'); } catch { discard = true; }
      throw error;
    } finally {
      db.release(discard);
    }
  }

  const match = 'account=$1 AND bucket=$2 AND app=$3 AND owner_id=$4 AND object_key=$5';

  function apply(owner: Identity, op: FileOp) {
    return transaction(async db => {
      const date = await db.query("SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM') AS period");
      const period = String(date.rows[0]?.period);
      if (!/^\d{4}-\d{2}$/.test(period)) throw new Error('Storage clock unavailable');
      const { ids, usage } = await usageFor(db, config, owner, period);
      const change = { bytes: 0, uploads: 0, reads: 0 };
      if (op.type === 'put') {
        change.bytes = op.bytes;
        change.uploads = 1;
        await db.query(`INSERT INTO assistant_storage_files
          (account,bucket,app,owner_id,object_key,bytes,guest) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [...context, owner.id, op.key, op.bytes, owner.guest]);
      } else if (op.type !== 'status') {
        const params = [...context, owner.id, op.key];
        const row = (await db.query('SELECT bytes, ready FROM assistant_storage_files WHERE ' + match, params)).rows[0];
        const expectedReady = !op.pending;
        if (!row || row.ready !== expectedReady) throw new StorageQuotaError('missing_file');
        if (op.type === 'get') change.reads = 1;
        if (op.type === 'release') {
          await db.query('DELETE FROM assistant_storage_files WHERE ' + match, params);
          change.bytes = -count(row.bytes);
        }
      }
      const alerts = reserve(config, usage, change);
      if (op.type !== 'status' && op.type !== 'check') await saveUsage(db, period, ids, usage);
      return { period, usage, alerts };
    });
  }

  async function confirm(owner: Identity, key: string) {
    await transaction(async db => {
      const result = await db.query('UPDATE assistant_storage_files SET ready=true WHERE ' + match + ' RETURNING object_key',
        [...context, owner.id, key]);
      if (!result.rows.length) throw new StorageQuotaError('missing_file');
    });
  }

  async function expired() {
    if (!config.retentionDays) return [];
    return transaction(async db => {
      const { rows } = await db.query(`SELECT owner_id, object_key FROM assistant_storage_files
        WHERE account=$1 AND bucket=$2 AND app=$3 AND guest AND ready
        AND created_at < now() - $4::int * interval '1 day' ORDER BY created_at LIMIT $5`,
        [...context, config.retentionDays, config.cleanupBatch]);
      return rows.map(row => ({
        key: String(row.object_key),
        owner: { id: String(row.owner_id), guest: true, limit: config.guest },
      }));
    });
  }

  return { identity, apply, confirm, expired };
}
