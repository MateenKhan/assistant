import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createBrowserModels } from './browser-models';
import { createKeyCheck, type CachedVerdict, type KeyCheckCache } from './key-check';
import { createKeyVault } from './key-vault';

const PLANTED = 'planted-check-value-R4tY';

type FakeFetch = typeof globalThis.fetch & { mock: { calls: unknown[][] } };

function answer(status: number, body: unknown): FakeFetch {
  return vi.fn(async () => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })) as unknown as FakeFetch;
}

function refuse(): FakeFetch {
  return vi.fn(async () => {
    throw new TypeError('Failed to fetch');
  }) as unknown as FakeFetch;
}

const ANTHROPIC_REPLY = {
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: 'claude-haiku-4-5',
  content: [{ type: 'text', text: 'ok' }],
  stop_reason: 'end_turn',
  stop_sequence: null,
  usage: { input_tokens: 9, output_tokens: 1 },
};

const ANTHROPIC_ERROR = (type: string) => ({ type: 'error', error: { type, message: 'refused' } });

function recordingCache(): KeyCheckCache & { stored: Map<string, CachedVerdict> } {
  const stored = new Map<string, CachedVerdict>();
  return { stored, get: (id) => stored.get(id), set: (id, verdict) => void stored.set(id, verdict) };
}

function setUp(fetch: FakeFetch, cache = recordingCache()) {
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'check-test' });
  const models = createBrowserModels(vault, { fetch });
  return { vault, cache, checker: createKeyCheck(vault, models, { cache }) };
}

describe('key check', () => {
  it('says works when the provider answers, with a tiny request and the browser header', async () => {
    const fetch = answer(200, ANTHROPIC_REPLY);
    const { checker } = setUp(fetch);
    const result = await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    expect(result.verdict).toBe('works');
    const [, init] = fetch.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
    expect(JSON.parse(String(init.body)).max_tokens).toBeLessThanOrEqual(8);
  });

  it('maps 401 to auth', async () => {
    const { checker } = setUp(answer(401, ANTHROPIC_ERROR('authentication_error')));
    const result = await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    expect(result).toMatchObject({ verdict: 'auth', status: 401 });
  });

  it('maps 429 to quota', async () => {
    const { checker } = setUp(answer(429, ANTHROPIC_ERROR('rate_limit_error')));
    const result = await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    expect(result).toMatchObject({ verdict: 'quota', status: 429 });
  });

  it('maps a network or cross-origin refusal to blocked', async () => {
    for (const provider of ['anthropic', 'openai', 'google', 'deepseek'] as const) {
      const { checker } = setUp(refuse());
      const result = await checker.check({ provider, apiKey: PLANTED });
      expect(result.verdict, provider).toBe('blocked');
    }
  });

  it('maps a server fault to failed, not to a key problem', async () => {
    const { checker } = setUp(answer(500, ANTHROPIC_ERROR('api_error')));
    expect((await checker.check({ provider: 'anthropic', apiKey: PLANTED })).verdict).toBe('failed');
  });

  it('caches the verdict per key hash and never caches the key itself', async () => {
    const fetch = answer(401, ANTHROPIC_ERROR('authentication_error'));
    const { checker, cache } = setUp(fetch);
    await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    const again = await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    expect(again).toMatchObject({ verdict: 'auth', fromCache: true });
    expect(fetch.mock.calls).toHaveLength(1);
    await checker.check({ provider: 'anthropic', apiKey: `${PLANTED}2` });
    expect(fetch.mock.calls).toHaveLength(2);
    const everything = JSON.stringify([...cache.stored.entries()]);
    expect(everything).not.toContain(PLANTED);
    expect(everything).not.toContain(PLANTED.slice(-4));
    await checker.check({ provider: 'anthropic', apiKey: PLANTED, force: true });
    expect(fetch.mock.calls).toHaveLength(3);
  });

  it('checks a saved key straight from the vault', async () => {
    const { checker, vault } = setUp(answer(200, ANTHROPIC_REPLY));
    expect(await checker.checkSaved('anthropic')).toBeNull();
    await vault.setKey('anthropic', PLANTED);
    expect((await checker.checkSaved('anthropic'))?.verdict).toBe('works');
  });

  it('never puts the key in a result or a refusal', async () => {
    const { checker } = setUp(answer(401, ANTHROPIC_ERROR('authentication_error')));
    const result = await checker.check({ provider: 'anthropic', apiKey: PLANTED });
    expect(JSON.stringify(result)).not.toContain(PLANTED);
    let refusal = '';
    try {
      await checker.check({ provider: 'nobody' as 'anthropic', apiKey: PLANTED });
    } catch (error) {
      refusal = `${String(error)} ${(error as Error).stack ?? ''}`;
    }
    expect(refusal).not.toBe('');
    expect(refusal).not.toContain(PLANTED);
  });
});
