import { IDBFactory } from 'fake-indexeddb';
import { streamText } from 'ai';
import { test, expect } from 'vitest';
import { createDevicePool } from './device';
import { createServerPool } from './server';
import { PROVIDERS } from './catalogue';

function mockStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    key: index => Array.from(values.keys())[index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
  };
}

function chatResponse(text: string) {
  const message = (delta: object, finish: string | null) => 'data: ' + JSON.stringify({
    id: 'answer', created: 0, model: 'example', object: 'chat.completion.chunk',
    choices: [{ index: 0, delta, finish_reason: finish }],
  }) + '\n\n';
  return new Response(message({ role: 'assistant', content: text }, null) + message({}, 'stop') + 'data: [DONE]\n\n', {
    headers: { 'content-type': 'text/event-stream' },
  });
}

test('device order survives reload, keys stay out of preferences and export is redacted by default', async () => {
  const options = { storage: mockStorage(), vault: { indexedDB: new IDBFactory() } };
  const pool = await createDevicePool(options);
  expect(pool.router.next()).toBeUndefined();
  for (const { id } of PROVIDERS) {
    await pool.configure({ id, enabled: true, model: id === 'openrouter' ? 'openrouter/free' : id === 'zai' ? 'glm-4.7-flash' : 'demo',
      ...(id === 'cloudflare' && { account: 'a'.repeat(32) }) }, 'fixture-value-' + id);
  }
  pool.move('groq', 'google');
  const again = await createDevicePool(options);
  expect(again.router.next()?.id).toBe('groq');
  expect(await again.exportEnv()).not.toContain('fixture-value-');
  expect(options.storage.getItem('assistant.providers.v1')).not.toContain('fixture-value-');
  for (const { id, env } of PROVIDERS) expect(await again.exportEnv(true)).toContain(env + '=fixture-value-' + id);
  await again.remove('groq');
  expect(again.router.next()?.id).toBe('google');
});

test('real SDK transports skip a throttled Google account and retain reset across device reloads', async () => {
  const calls: string[] = [];
  const send: typeof fetch = async url => {
    calls.push(new URL(String(url)).host);
    if (calls.length === 1) return new Response('{}', { status: 429, headers: { 'Retry-After': '20' } });
    return chatResponse('ready');
  };
  const options = { fetch: send, storage: mockStorage(), vault: { indexedDB: new IDBFactory() } };
  const pool = await createDevicePool(options);
  for (const row of pool.rows().slice(0, 2)) await pool.configure({ ...row, enabled: true }, 'test-value-' + row.id);
  let text = '';
  for await (const event of pool.transport().send([{ role: 'user', content: 'Hello' }])) {
    if (event.type === 'text') text += event.delta;
  }
  expect(calls).toEqual(['generativelanguage.googleapis.com', 'api.groq.com']);
  expect(text).toBe('ready');
  expect((await createDevicePool(options)).router.next()?.id).toBe('groq');
});

test('server skips an unavailable provider, consumes one stream and closes the reservation', async () => {
  const routes = PROVIDERS.slice(1, 3).map(({ id, model }) => ({ id, model }));
  let calls = 0;
  const pool = createServerPool({
    routes, readKey: () => 'local-test-value',
    fetch: async () => ++calls === 1 ? new Response('{}', { status: 503 }) : chatResponse('next'),
  });
  const result = streamText({ model: pool.model, prompt: 'Hello', maxRetries: 0 });
  expect(await result.text).toBe('next');
  expect(calls).toBe(2);
  expect(pool.router.next()?.id).toBe('openrouter');
});

test('server rejects unapproved trials and non-free OpenRouter models', () => {
  expect(() => createServerPool({ routes: [{ id: 'cerebras', model: 'example' }] })).toThrow();
  expect(() => createServerPool({ routes: [{ id: 'openrouter', model: 'paid' }] })).toThrow();
});

test('after first text, failures never replay the request on a second provider', async () => {
  let calls = 0;
  const pool = createServerPool({
    routes: PROVIDERS.slice(1, 3).map(({ id, model }) => ({ id, model })),
    readKey: () => 'local-test-value',
    fetch: async () => {
      calls++;
      const data = await chatResponse('partial').text();
      const first = data.slice(0, data.indexOf('\n\n') + 2);
      return new Response(first + 'data: {"error":{"message":"interrupted","type":"server_error"}}\n\n', {
        headers: { 'content-type': 'text/event-stream' },
      });
    },
  });
  const output = await pool.model.doStream({ prompt: [{ role: 'user', content: [{ type: 'text', text: 'Hi' }] }] });
  const reader = output.stream.getReader();
  const read = async () => {
    for (;;) {
      const part = await reader.read();
      if (part.done) return;
    }
  };
  await expect(read()).rejects.toThrow('Provider stream interrupted');
  expect(calls).toBe(1);
});

test('paid pools are isolated, need explicit server permission and cannot rescue a failed benchmark', async () => {
  const hosts: string[] = [];
  const options = { storage: mockStorage(), vault: { indexedDB: new IDBFactory() }, fetch: async (url: RequestInfo | URL) => {
    hosts.push(new URL(String(url)).host);
    return new Response('{}', { status: 429 });
  } };
  const free = await createDevicePool(options);
  const paid = await createDevicePool({ ...options, tier: 'paid' });
  const route = { id: 'openai', model: 'gpt-5.4-mini', enabled: true } as const;
  expect(() => createServerPool({ routes: [route], allowEvaluation: true })).toThrow();
  expect(createServerPool({ routes: [route], allowPaid: true }).router.next()?.id).toBe('openai');
  await expect(free.configure(route, 'fixture-value-gpt')).rejects.toThrow();
  await paid.configure(route, 'fixture-value-gpt');
  await paid.configure({ id: 'deepseek', model: 'deepseek-flash', enabled: true }, 'fixture-value-second');
  expect(free.router.next()).toBeUndefined();
  expect(paid.rows().every(row => !PROVIDERS.some(item => item.id === row.id))).toBe(true);
  await expect(paid.probe(route, 'Test', 'Hello', new AbortController().signal)).rejects.toThrow();
  expect(hosts).toEqual(['api.openai.com']);
  expect(paid.router.next()?.id).toBe('deepseek');
  expect(await paid.exportEnv()).toContain('OPENAI_API_KEY=');
  expect(await free.exportEnv()).not.toContain('OPENAI_API_KEY');
});

test('pinned probes use device headers for Claude and reject mixed server pools', async () => {
  const options = { storage: mockStorage(), vault: { indexedDB: new IDBFactory() }, tier: 'paid' as const };
  let headers = new Headers();
  let body = '';
  const pool = await createDevicePool({ ...options, fetch: async (_, request) => {
    headers = new Headers(request?.headers);
    body = String(request?.body);
    return new Response('{}', { status: 400 });
  } });
  const row = { id: 'anthropic', model: 'claude-haiku-5-5', enabled: true } as const;
  await pool.configure(row, 'fixture-value-claude');
  await expect(pool.probe(row, 'instructions', 'my prompt', new AbortController().signal)).rejects.toThrow();
  expect(body).toContain('my prompt');
  expect(headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
  expect(() => createServerPool({ allowPaid: true, routes: [row, { id: 'google', model: 'demo' }] })).toThrow();
});
