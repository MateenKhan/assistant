import type { StorageAlert, StorageLimits, StorageMetric, StorageScope, StorageSettings } from './config';

export type StorageRefusal = 'uploads_paused' | 'file_size' | 'quota_exceeded' | 'missing_file';

export class StorageQuotaError extends Error {
  constructor(readonly code: StorageRefusal, readonly scope?: StorageScope, readonly metric?: StorageMetric) {
    super(code);
    this.name = 'StorageQuotaError';
  }
}

export type StorageUsage = { scope: StorageScope; used: StorageLimits; limits: Partial<StorageLimits> };

function level(used: number, limit: number, config: StorageSettings) {
  if (used >= limit) return 'full';
  const percent = 100 * used / limit;
  if (percent >= config.critical) return 'critical';
  if (percent >= config.warning) return 'warning';
  return null;
}

export function reserve(config: StorageSettings, usage: StorageUsage[], change: StorageLimits) {
  const alerts: StorageAlert[] = [];
  for (const { scope, used, limits } of usage) {
    for (const metric of ['bytes', 'uploads', 'reads'] as const) {
      const delta = change[metric];
      if (!delta) continue;
      const limit = limits[metric];
      const next = used[metric] + delta;
      if (limit !== undefined && delta > 0) {
        if (config.enforce && next > limit) throw new StorageQuotaError('quota_exceeded', scope, metric);
        const threshold = level(next, limit, config);
        if (threshold && threshold !== level(used[metric], limit, config)) {
          alerts.push({ scope, metric, level: threshold, used: next, limit });
        }
      }
      if (next < 0 || !Number.isSafeInteger(next)) throw new Error('Invalid Assistant storage counter');
      used[metric] = next;
    }
  }
  return alerts;
}
