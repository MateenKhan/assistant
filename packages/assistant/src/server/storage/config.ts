import { readStorageEnv } from '../env';
import { storagePrices } from './pricing';

export type StorageOwner = { kind: 'user' | 'guest'; id: string };
export type StorageLimits = { bytes: number; uploads: number; reads: number };
export type StorageScope = 'account' | 'bucket' | 'app' | 'owner';
export type StorageMetric = keyof StorageLimits;
export type StorageAlert = {
  scope: StorageScope;
  metric: StorageMetric;
  level: 'warning' | 'critical' | 'full';
  used: number;
  limit: number;
};

type Name = keyof ReturnType<typeof readStorageEnv>;

function invalid(name: Name): never {
  throw new Error('Missing or invalid Assistant storage setting ' + name);
}

function overrides(raw: string | undefined) {
  const key = 'ASSISTANT_STORAGE_USER_OVERRIDES';
  const limits = new Map<string, number>();
  if (!raw) return limits;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return invalid(key); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) invalid(key);
  for (const [id, limit] of Object.entries(parsed)) {
    if (!id || typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0) invalid(key);
    limits.set(id, limit);
  }
  return limits;
}

export function storageSettings() {
  const env = readStorageEnv();
  function value(name: Name): string {
    return env[name]?.trim() || invalid(name);
  }
  function flag(name: Name) {
    const raw = value(name);
    if (raw !== 'true' && raw !== 'false') invalid(name);
    return raw === 'true';
  }
  function count(name: Name) {
    const raw = value(name);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) invalid(name);
    return Number(raw);
  }
  if (!env.ASSISTANT_STORAGE_ENABLED?.trim() || !flag('ASSISTANT_STORAGE_ENABLED')) return null;
  const endpoint = value('ASSISTANT_R2_ENDPOINT').toLowerCase();
  const match = /^https:\/\/([a-z0-9]+)(?:\.[a-z0-9-]+)?\.r2\.cloudflarestorage\.com\/?$/.exec(endpoint);
  if (!match?.[1]) invalid('ASSISTANT_R2_ENDPOINT');
  const bucket = value('ASSISTANT_R2_BUCKET');
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) invalid('ASSISTANT_R2_BUCKET');
  const prefix = value('ASSISTANT_R2_PREFIX');
  if (!/^(?:[a-zA-Z0-9_-]+\/)+$/.test(prefix) || prefix.length > 900) invalid('ASSISTANT_R2_PREFIX');
  const warning = count('ASSISTANT_STORAGE_WARNING_PERCENT');
  const critical = count('ASSISTANT_STORAGE_CRITICAL_PERCENT');
  if (warning < 1 || warning >= critical) invalid('ASSISTANT_STORAGE_WARNING_PERCENT');
  if (critical >= 100) invalid('ASSISTANT_STORAGE_CRITICAL_PERCENT');
  const cleanupBatch = count('ASSISTANT_STORAGE_CLEANUP_BATCH');
  if (!cleanupBatch) invalid('ASSISTANT_STORAGE_CLEANUP_BATCH');
  return {
    account: match[1], bucket, prefix, app: value('ASSISTANT_STORAGE_APP'),
    connection: {
      endPoint: new URL(endpoint).hostname,
      region: value('ASSISTANT_R2_REGION'),
      accessKey: value('ASSISTANT_R2_ACCESS_KEY'),
      secretKey: value('ASSISTANT_R2_SECRET_KEY'),
      useSSL: true, pathStyle: true,
    },
    enforce: flag('ASSISTANT_STORAGE_QUOTA_ENABLED'),
    uploads: flag('ASSISTANT_STORAGE_UPLOADS_ENABLED'),
    maxFile: count('ASSISTANT_STORAGE_MAX_FILE_BYTES'),
    guest: count('ASSISTANT_STORAGE_GUEST_BYTES'),
    user: count('ASSISTANT_STORAGE_USER_BYTES'),
    userLimits: overrides(env.ASSISTANT_STORAGE_USER_OVERRIDES),
    prices: storagePrices(env.ASSISTANT_STORAGE_PRICING),
    warning, critical, cleanupBatch, retentionDays: count('ASSISTANT_STORAGE_GUEST_RETENTION_DAYS'),
    limits: {
      account: {
        bytes: count('ASSISTANT_STORAGE_ACCOUNT_BYTES'),
        uploads: count('ASSISTANT_STORAGE_ACCOUNT_UPLOADS'),
        reads: count('ASSISTANT_STORAGE_ACCOUNT_READS'),
      },
      bucket: {
        bytes: count('ASSISTANT_STORAGE_BUCKET_BYTES'),
        uploads: count('ASSISTANT_STORAGE_BUCKET_UPLOADS'),
        reads: count('ASSISTANT_STORAGE_BUCKET_READS'),
      },
      app: {
        bytes: count('ASSISTANT_STORAGE_APP_BYTES'),
        uploads: count('ASSISTANT_STORAGE_APP_UPLOADS'),
        reads: count('ASSISTANT_STORAGE_APP_READS'),
      },
    },
  };
}

export type StorageSettings = NonNullable<ReturnType<typeof storageSettings>>;
