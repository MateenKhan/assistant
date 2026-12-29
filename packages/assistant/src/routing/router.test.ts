import { expect, test, vi } from 'vitest';
import { createRouter, memoryState } from './router';
import { PROVIDERS } from './catalogue';

const rows = () => PROVIDERS.slice(0, 2).map(({ id }) => ({ id, model: 'demo' }));

test('priority, shared cooldown, reset and editable order', async () => {
  let now = 1000;
  const state = memoryState();
  const config = { routes: rows, state, now: () => now };
  const first = createRouter(config);
  const second = createRouter(config);
  expect(first.next()?.id).toBe('google');
  const use = vi.fn(async ({ id }: { id: string }) => {
    if (id === 'google') throw { statusCode: 429, responseHeaders: { 'retry-after': '30' } };
    return id;
  });
  expect(await first.run(use)).toBe('groq');
  expect(use).toHaveBeenCalledTimes(2);
  expect(second.next()?.id).toBe('groq');
  expect(second.status('google').until).toBe(31000);
  now = 31000;
  expect(second.next()?.id).toBe('google');
  expect(createRouter({ routes: () => rows().reverse() }).next()?.id).toBe('groq');
});

test('parallel requests reserve different slots, invalid requests never replay', async () => {
  const pool = createRouter({ routes: rows });
  const ids = await Promise.all([1, 2].map(() => pool.run(async row => row.id)));
  expect(new Set(ids).size).toBe(2);
  const bad = vi.fn(async () => { throw { statusCode: 400 }; });
  await expect(pool.run(bad)).rejects.toMatchObject({ code: 'invalid_request' });
  expect(bad).toHaveBeenCalledTimes(1);
});

test('disabled credentials, aborts, exhausted pool and timeouts', async () => {
  const pool = createRouter({ routes: rows, timeoutMs: 15 });
  const controller = new AbortController();
  controller.abort();
  const send = vi.fn();
  await expect(pool.run(send, controller.signal)).rejects.toMatchObject({ code: 'aborted' });
  expect(send).not.toHaveBeenCalled();
  await expect(pool.run(async row => {
    if (row.id === 'google') throw { statusCode: 401 };
    return new Promise(() => {});
  })).rejects.toMatchObject({ code: 'unavailable' });
  expect(pool.status('google').reason).toBe('credentials');
  expect(pool.next()).toBeUndefined();
  pool.reset('google');
  expect(pool.next()?.id).toBe('google');
});

test('worker restores Google at its reset without sending background prompts', async () => {
  vi.useFakeTimers();
  try {
    const pool = createRouter({ routes: rows });
    const spy = vi.fn();
    const stop = pool.startWorker(spy);
    pool.observe('google', new Headers({ 'x-ratelimit-remaining-tokens': '0', 'x-ratelimit-reset-tokens': '2s' }));
    expect(spy.mock.lastCall?.[0]?.id).toBe('groq');
    vi.advanceTimersByTime(2000);
    expect(spy.mock.lastCall?.[0]?.id).toBe('google');
    stop();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test('malformed tasks do not leak data or redirect prompts to another provider', async () => {
  const pool = createRouter({ routes: rows });
  const call = vi.fn(async () => { throw new Error('private payload'); });
  await expect(pool.run(call)).rejects.toMatchObject({ message: 'invalid_request' });
  expect(call).toHaveBeenCalledTimes(1);
});

test('remaining quota persists and only the exhausted window delays routing', () => {
  const state = memoryState();
  const settings = { routes: rows, state, now: () => 1000 };
  const first = createRouter(settings);
  first.observe('google', new Headers({
    'x-ratelimit-remaining-requests': '29', 'x-ratelimit-limit-requests': '30',
    'x-ratelimit-reset-requests': '1h', 'x-ratelimit-remaining-tokens': '0',
    'x-ratelimit-reset-tokens': '1m12s',
  }));
  const again = createRouter(settings);
  expect(again.status('google').until).toBe(73000);
  expect(again.status('google').limits?.[0]).toMatchObject({ remaining: 29, limit: 30 });
  expect(again.next()?.id).toBe('groq');
});
