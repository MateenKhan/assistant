import type { SharedV4ProviderOptions } from '@ai-sdk/provider';

export type CacheLifetime = { ttl: string; ms: number; writeTimes: number };

export type CacheRow = {
  provider: string;
  readTimes: number;
  maxMarks: number;
  lifetimes: readonly CacheLifetime[];
  minTokens(modelId: string): number;
  mark(lifetime: CacheLifetime): SharedV4ProviderOptions;
};

type MinTokensRule = { model: RegExp; tokens: number };

const ANTHROPIC_MIN_TOKENS: readonly MinTokensRule[] = [
  { model: /^claude-haiku-5-5/, tokens: 512 },
  { model: /^claude-(opus|haiku)-4-5/, tokens: 4096 },
  { model: /^claude-haiku-3/, tokens: 2048 },
];

const ANTHROPIC_OTHER_MIN_TOKENS = 1024;

const ANTHROPIC_LIFETIMES: readonly CacheLifetime[] = [
  { ttl: '5m', ms: 300_000, writeTimes: 1.25 },
  { ttl: '1h', ms: 3_600_000, writeTimes: 2 },
];

export const CACHE_ROWS: readonly CacheRow[] = [
  {
    provider: 'anthropic',
    readTimes: 0.1,
    maxMarks: 4,
    lifetimes: ANTHROPIC_LIFETIMES,
    minTokens: (modelId) => ANTHROPIC_MIN_TOKENS.find((rule) => rule.model.test(modelId))?.tokens ?? ANTHROPIC_OTHER_MIN_TOKENS,
    mark: (lifetime) => ({ anthropic: { cacheControl: { type: 'ephemeral', ttl: lifetime.ttl } } }),
  },
];

export function findCacheRow(rows: readonly CacheRow[], provider: string): CacheRow | null {
  return rows.find((row) => row.provider === provider) ?? null;
}
