import type { SharedV4ProviderOptions } from '@ai-sdk/provider';

export type CacheLifetime = { ttl: string; ms: number; writeTimes: number };

export type CacheRow = {
  provider: string;
  maxMarks: number;
  lifetimes: readonly CacheLifetime[];
  readTimes(modelId: string): number;
  minTokens(modelId: string): number;
  mark(lifetime: CacheLifetime): SharedV4ProviderOptions;
};

type ModelCacheRow = { model: string; minTokens: number; readTimes: number };

const ANTHROPIC_MODELS: readonly ModelCacheRow[] = [
  { model: 'claude-fable-5-2', minTokens: 512, readTimes: 0.025 },
  { model: 'claude-mythos-5-2', minTokens: 512, readTimes: 0.025 },
  { model: 'claude-fable-5-1', minTokens: 512, readTimes: 0.025 },
  { model: 'claude-mythos-5-1', minTokens: 512, readTimes: 0.025 },
  { model: 'claude-fable-5', minTokens: 512, readTimes: 0.1 },
  { model: 'claude-mythos-5', minTokens: 512, readTimes: 0.1 },
  { model: 'claude-mythos-preview', minTokens: 2048, readTimes: 0.1 },
  { model: 'claude-opus-5-6', minTokens: 512, readTimes: 0.05 },
  { model: 'claude-opus-5-5', minTokens: 512, readTimes: 0.05 },
  { model: 'claude-opus-5', minTokens: 512, readTimes: 0.1 },
  { model: 'claude-opus-4-8', minTokens: 1024, readTimes: 0.1 },
  { model: 'claude-opus-4-7', minTokens: 2048, readTimes: 0.1 },
  { model: 'claude-opus-4-6', minTokens: 4096, readTimes: 0.1 },
  { model: 'claude-opus-4-5', minTokens: 4096, readTimes: 0.1 },
  { model: 'claude-opus-4-1', minTokens: 1024, readTimes: 0.1 },
  { model: 'claude-sonnet-5-6', minTokens: 512, readTimes: 0.05 },
  { model: 'claude-sonnet-5-5', minTokens: 512, readTimes: 0.05 },
  { model: 'claude-sonnet-5', minTokens: 1024, readTimes: 0.1 },
  { model: 'claude-sonnet-4-6', minTokens: 1024, readTimes: 0.1 },
  { model: 'claude-haiku-5-5', minTokens: 512, readTimes: 0.1 },
  { model: 'claude-haiku-4-5', minTokens: 4096, readTimes: 0.1 },
];

const ANTHROPIC_UNKNOWN_MODEL = {
  minTokens: Math.max(...ANTHROPIC_MODELS.map((row) => row.minTokens)),
  readTimes: Math.max(...ANTHROPIC_MODELS.map((row) => row.readTimes)),
};

const MODEL_DATE = /-(\d{8}|latest)$/;

function anthropicModel(modelId: string): { minTokens: number; readTimes: number } {
  const name = modelId.replace(MODEL_DATE, '');
  return ANTHROPIC_MODELS.find((row) => row.model === name) ?? ANTHROPIC_UNKNOWN_MODEL;
}

const ANTHROPIC_LIFETIMES: readonly CacheLifetime[] = [
  { ttl: '5m', ms: 300_000, writeTimes: 1.25 },
  { ttl: '1h', ms: 3_600_000, writeTimes: 2 },
];

export const CACHE_ROWS: readonly CacheRow[] = [
  {
    provider: 'anthropic',
    maxMarks: 4,
    lifetimes: ANTHROPIC_LIFETIMES,
    readTimes: (modelId) => anthropicModel(modelId).readTimes,
    minTokens: (modelId) => anthropicModel(modelId).minTokens,
    mark: (lifetime) => ({ anthropic: { cacheControl: { type: 'ephemeral', ttl: lifetime.ttl } } }),
  },
];

export function findCacheRow(rows: readonly CacheRow[], provider: string): CacheRow | null {
  return rows.find((row) => row.provider === provider) ?? null;
}
