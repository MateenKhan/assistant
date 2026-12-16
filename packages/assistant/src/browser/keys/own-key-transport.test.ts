import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createBrowserModels } from './browser-models';
import type { ChatEvent, ChatTransport } from './chat-transport';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport, type StreamPart, type StreamRunner } from './own-key-transport';

const PLANTED = 'planted-stream-value-P2vN';

async function collect(transport: ChatTransport, provider?: string): Promise<ChatEvent[]> {
  const events: ChatEvent[] = [];
  const options = provider === undefined ? {} : { provider };
  for await (const event of transport.send([{ role: 'user', content: 'hello' }], options)) events.push(event);
  return events;
}

function scripted(parts: StreamPart[]): StreamRunner {
  return async function* () {
    for (const part of parts) yield part;
  };
}

async function setUp(run?: StreamRunner, fetch?: typeof globalThis.fetch) {
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'transport-test' });
  const models = createBrowserModels(vault, fetch ? { fetch } : {});
  return { vault, transport: createOwnKeyTransport(models, run ? { run } : {}) };
}

describe('own-key transport', () => {
  it('streams the same events the server sends, with no daily limit in the way', async () => {
    const { vault, transport } = await setUp(scripted([
      { type: 'text', delta: 'Hel' },
      { type: 'text', delta: 'lo' },
      { type: 'usage', inputTokens: 5, outputTokens: 2 },
    ]));
    await vault.setKey('google', PLANTED);
    await vault.setPreferredModel('google', 'gemini-2.5-pro');
    expect(await collect(transport)).toEqual([
      { type: 'model', provider: 'google', model: 'gemini-2.5-pro' },
      { type: 'text', delta: 'Hel' },
      { type: 'text', delta: 'lo' },
      { type: 'usage', inputTokens: 5, outputTokens: 2 },
      { type: 'done' },
    ]);
  });

  it('says no_key when the user has not saved one', async () => {
    const { transport } = await setUp(scripted([]));
    expect(await collect(transport)).toEqual([{ type: 'error', code: 'no_key' }, { type: 'done' }]);
  });

  it('turns a provider refusal into an error code that never carries the key', async () => {
    const { vault, transport } = await setUp(scripted([
      { type: 'text', delta: 'partial' },
      { type: 'error', error: Object.assign(new Error(`bad key ${PLANTED}`), { statusCode: 401 }) },
    ]));
    await vault.setKey('openai', PLANTED);
    const events = await collect(transport, 'openai');
    expect(events.slice(-2)).toEqual([{ type: 'error', code: 'auth' }, { type: 'done' }]);
    expect(JSON.stringify(events)).not.toContain(PLANTED);
  });

  it('reports a real provider 401 through the AI SDK as auth', async () => {
    const fetch = vi.fn(async () => new Response(
      JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )) as unknown as typeof globalThis.fetch;
    const { vault, transport } = await setUp(undefined, fetch);
    await vault.setKey('anthropic', PLANTED);
    const events = await collect(transport, 'anthropic');
    expect(events).toEqual([
      { type: 'model', provider: 'anthropic', model: 'claude-haiku-5-5' },
      { type: 'error', code: 'auth' },
      { type: 'done' },
    ]);
  });

  it('reports a cross-origin refusal through the AI SDK as blocked', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof globalThis.fetch;
    const { vault, transport } = await setUp(undefined, fetch);
    await vault.setKey('deepseek', PLANTED);
    const events = await collect(transport, 'deepseek');
    expect(events.slice(-2)).toEqual([{ type: 'error', code: 'blocked' }, { type: 'done' }]);
  });
});
