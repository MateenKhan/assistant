import type { LanguageModel } from 'ai';
import type { BrowserModelFactory } from './browser-models';
import { failureKind, failureStatus } from './failure-kind';
import type { KeyVault } from './key-vault';
import { assertProviderId, type ProviderId } from './providers';

export type KeyVerdict = 'works' | 'quota' | 'auth' | 'blocked' | 'failed';

export type KeyCheckResult = {
  provider: ProviderId;
  modelId: string;
  verdict: KeyVerdict;
  status?: number;
  checkedAt: number;
  fromCache: boolean;
};

export type CachedVerdict = Omit<KeyCheckResult, 'fromCache'>;

export type KeyCheckCache = {
  get(id: string): CachedVerdict | undefined;
  set(id: string, verdict: CachedVerdict): void;
};

export type ProbeRequest = {
  model: LanguageModel;
  prompt: string;
  maxOutputTokens: number;
  abortSignal: AbortSignal;
};

export type Probe = (request: ProbeRequest) => Promise<unknown>;

export type KeyCheckSettings = {
  prompt?: string;
  maxOutputTokens?: number;
  timeoutMs?: number;
  keepFor?: Partial<Record<KeyVerdict, number>>;
  cache?: KeyCheckCache;
  now?: () => number;
  probe?: Probe;
};

export type KeyCheckRequest = {
  provider: ProviderId;
  apiKey: string;
  modelId?: string;
  force?: boolean;
};

export type KeyCheck = {
  check(request: KeyCheckRequest): Promise<KeyCheckResult>;
  checkSaved(provider: ProviderId, options?: { modelId?: string; force?: boolean }): Promise<KeyCheckResult | null>;
};

const HOUR = 60 * 60 * 1000;

export const DEFAULT_KEY_CHECK_SETTINGS = {
  prompt: 'Reply with the single word: ok',
  maxOutputTokens: 8,
  timeoutMs: 20_000,
  keepFor: { works: 24 * HOUR, quota: HOUR, auth: 24 * HOUR, blocked: 24 * HOUR, failed: 0 },
} as const;

export function createMemoryCheckCache(): KeyCheckCache {
  const entries = new Map<string, CachedVerdict>();
  return {
    get: (id) => entries.get(id),
    set: (id, verdict) => {
      entries.set(id, verdict);
    },
  };
}

const defaultProbe: Probe = async (request) => {
  const { generateText } = await import('ai');
  return generateText({ ...request, maxRetries: 0 });
};

async function keyHash(provider: ProviderId, apiKey: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${provider}\n${apiKey}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createKeyCheck(vault: KeyVault, models: BrowserModelFactory, settings: KeyCheckSettings = {}): KeyCheck {
  const prompt = settings.prompt ?? DEFAULT_KEY_CHECK_SETTINGS.prompt;
  const maxOutputTokens = settings.maxOutputTokens ?? DEFAULT_KEY_CHECK_SETTINGS.maxOutputTokens;
  const timeoutMs = settings.timeoutMs ?? DEFAULT_KEY_CHECK_SETTINGS.timeoutMs;
  const keepFor = { ...DEFAULT_KEY_CHECK_SETTINGS.keepFor, ...settings.keepFor };
  const cache = settings.cache ?? createMemoryCheckCache();
  const now = settings.now ?? Date.now;
  const probe = settings.probe ?? defaultProbe;

  function stillFresh(entry: CachedVerdict | undefined): entry is CachedVerdict {
    return entry !== undefined && now() - entry.checkedAt < keepFor[entry.verdict];
  }

  async function ask(provider: ProviderId, apiKey: string, modelId: string): Promise<CachedVerdict> {
    const timer = new AbortController();
    const bell = setTimeout(() => timer.abort(), timeoutMs);
    try {
      const { model } = await models.withKey(provider, apiKey, modelId);
      await probe({ model, prompt, maxOutputTokens, abortSignal: timer.signal });
      return { provider, modelId, verdict: 'works', checkedAt: now() };
    } catch (error) {
      const status = failureStatus(error);
      const verdict = failureKind(error);
      return { provider, modelId, verdict, checkedAt: now(), ...(status === undefined ? {} : { status }) };
    } finally {
      clearTimeout(bell);
    }
  }

  async function check(request: KeyCheckRequest): Promise<KeyCheckResult> {
    const provider = assertProviderId(request.provider);
    const modelId = await models.modelIdFor(provider, request.modelId);
    const id = `${await keyHash(provider, request.apiKey)}:${modelId}`;
    const known = cache.get(id);
    if (!request.force && stillFresh(known)) return { ...known, fromCache: true };
    const fresh = await ask(provider, request.apiKey, modelId);
    cache.set(id, fresh);
    return { ...fresh, fromCache: false };
  }

  return {
    check,
    async checkSaved(provider, options = {}) {
      const apiKey = await vault.readKey(assertProviderId(provider));
      return apiKey ? check({ provider, apiKey, ...options }) : null;
    },
  };
}
