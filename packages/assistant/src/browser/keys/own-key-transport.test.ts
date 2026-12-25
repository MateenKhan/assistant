import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createBrowserModels } from './browser-models';
import type { ChatEvent, ChatTransport } from './chat-transport';
import { createKeyVault } from './key-vault';
import type { GroundingReply } from '../transport/server-grounding';
import { createOwnKeyTransport, type StreamPart, type StreamRequest, type StreamRunner } from './own-key-transport';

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
    expect(events.slice(-2)).toEqual([{ type: 'error', code: 'key_refused' }, { type: 'done' }]);
    expect(JSON.stringify(events)).not.toContain(PLANTED);
  });

  it('reports a real provider 401 through the AI SDK as a refused key', async () => {
    const fetch = vi.fn(async () => new Response(
      JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )) as unknown as typeof globalThis.fetch;
    const { vault, transport } = await setUp(undefined, fetch);
    await vault.setKey('anthropic', PLANTED);
    const events = await collect(transport, 'anthropic');
    expect(events).toEqual([
      { type: 'model', provider: 'anthropic', model: 'claude-haiku-5-5' },
      { type: 'error', code: 'key_refused' },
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

describe('own-key transport with grounding', () => {
  const GROUNDED = { kind: 'answer' as const, sources: [{ id: 'door-hinge', title: 'Change a door hinge', kind: 'guide' }], system: 'ENTRIES-BLOCK', maxOutputTokens: 600 };

  async function grounded(reply: () => Promise<GroundingReply>, withKey = true) {
    const ground = vi.fn(reply);
    const requests: StreamRequest[] = [];
    const run: StreamRunner = async function* (request) {
      requests.push(request);
      yield { type: 'text', delta: 'Use hinges' };
    };
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'grounded-test' });
    if (withKey) await vault.setKey('anthropic', PLANTED);
    const transport = createOwnKeyTransport(createBrowserModels(vault), { run, ground, system: 'BASE' });
    return { ground, requests, events: await collect(transport) };
  }

  it('checks the key before grounding, so a missing key costs no grounding call', async () => {
    const { ground, events } = await grounded(async () => GROUNDED, false);
    expect(ground).not.toHaveBeenCalled();
    expect(events).toEqual([{ type: 'error', code: 'no_key' }, { type: 'done' }]);
  });

  it('sends the sources, then streams with the entries added to the system text, the cap and thinking off', async () => {
    const { ground, requests, events } = await grounded(async () => GROUNDED);
    expect(ground).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      { type: 'sources', sources: GROUNDED.sources },
      { type: 'model', provider: 'anthropic', model: 'claude-haiku-5-5' },
      { type: 'text', delta: 'Use hinges' },
      { type: 'done' },
    ]);
    expect(requests[0]?.system).toBe('BASE\n\nENTRIES-BLOCK');
    expect(requests[0]?.maxOutputTokens).toBe(600);
    expect(requests[0]?.providerOptions).toEqual({ anthropic: { thinking: { type: 'disabled' }, effort: 'low' } });
  });

  it.each(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2'])(
    'leaves thinking alone for %s, a Claude model that refuses thinking turned off',
    async (modelId) => {
      const requests: StreamRequest[] = [];
      const run: StreamRunner = async function* (request) {
        requests.push(request);
        yield { type: 'text', delta: 'Use hinges' };
      };
      const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: `grounded-${modelId}` });
      await vault.setKey('anthropic', PLANTED);
      const transport = createOwnKeyTransport(createBrowserModels(vault), { run, ground: async () => GROUNDED });
      for await (const event of transport.send([{ role: 'user', content: 'hello' }], { provider: 'anthropic', model: modelId })) void event;
      expect(requests).toHaveLength(1);
      expect(requests[0]?.providerOptions).toBeUndefined();
    },
  );

  it('shows a notice with no model call and exactly one done', async () => {
    const notice: ChatEvent = { type: 'notice', reason: 'off_topic', text: 'Only Zelva.', suggestions: ['Add a shelf'] };
    const { requests, events } = await grounded(async () => ({ kind: 'notice', events: [notice, { type: 'done' }] }));
    expect(requests).toHaveLength(0);
    expect(events).toEqual([notice, { type: 'done' }]);
  });

  it('never answers ungrounded when grounding fails or throws', async () => {
    const refused = await grounded(async () => ({ kind: 'error', code: 'burst' }));
    expect(refused.requests).toHaveLength(0);
    expect(refused.events).toEqual([{ type: 'error', code: 'burst' }, { type: 'done' }]);
    const thrown = await grounded(async () => {
      throw new Error('down');
    });
    expect(thrown.requests).toHaveLength(0);
    expect(thrown.events).toEqual([{ type: 'error', code: 'grounding_unavailable' }, { type: 'done' }]);
  });
});

describe('own-key transport without a key, showing cards', () => {
  const CARDS = [
    {
      id: 'add-shelf',
      title: 'Add a shelf',
      kind: 'how-to',
      text: 'Put a new shelf in a bay.',
      steps: { desktop: ['Click the bay.', 'Press Add shelf.'], phone: ['Tap the bay.', 'Tap Add shelf.'] },
    },
    { id: 'faq-hinge', title: 'Which hinges?', kind: 'faq', text: 'Soft close hinges.', link: '/help/hinges' },
  ];
  const ANSWER = {
    kind: 'answer' as const,
    sources: CARDS.map(({ id, title, kind }) => ({ id, title, kind })),
    cards: CARDS,
    system: 'ENTRIES',
    maxOutputTokens: 600,
  };

  async function cardsOnly(reply: () => Promise<GroundingReply>, device: 'desktop' | 'phone' = 'desktop') {
    const ground = vi.fn(reply);
    const run = vi.fn(scripted([{ type: 'text', delta: 'never' }]));
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: `cards-${device}` });
    const transport = createOwnKeyTransport(createBrowserModels(vault), { run, ground, withoutKey: 'cards', device: () => device });
    return { ground, run, events: await collect(transport) };
  }

  it('shows the best card with its steps for the device, calls no model and asks for a key after', async () => {
    const { ground, run, events } = await cardsOnly(async () => ANSWER, 'phone');
    expect(ground).toHaveBeenCalledTimes(1);
    expect(run).not.toHaveBeenCalled();
    expect(events).toEqual([
      { type: 'sources', sources: ANSWER.sources },
      { type: 'text', delta: '**Add a shelf**\n\nPut a new shelf in a bay.\n\n1. Tap the bay.\n2. Tap Add shelf.' },
      { type: 'error', code: 'cards_only' },
      { type: 'done' },
    ]);
  });

  it('shows a help answer as its title and text', async () => {
    const { events } = await cardsOnly(async () => ({ ...ANSWER, cards: [CARDS[1]!] }));
    expect(events[1]).toEqual({ type: 'text', delta: '**Which hinges?**\n\nSoft close hinges.' });
  });

  it('sends the drawn cards of the app in place of the plain text card', async () => {
    const answerCards = [{ id: 'shelf', title: 'Add a shelf' }];
    const { run, events } = await cardsOnly(async () => ({ ...ANSWER, answerCards }));
    expect(run).not.toHaveBeenCalled();
    expect(events).toEqual([
      { type: 'sources', sources: ANSWER.sources },
      { type: 'cards', cards: answerCards },
      { type: 'error', code: 'cards_only' },
      { type: 'done' },
    ]);
  });

  it('passes an off-topic notice through and says no_key when there is nothing to show', async () => {
    const notice: ChatEvent = { type: 'notice', reason: 'off_topic', text: 'Only Zelva.' };
    const off = await cardsOnly(async () => ({ kind: 'notice', events: [notice] }));
    expect(off.events).toEqual([notice, { type: 'done' }]);
    const empty = await cardsOnly(async () => ({ ...ANSWER, cards: [] }));
    expect(empty.events).toEqual([{ type: 'error', code: 'no_key' }, { type: 'done' }]);
    const failed = await cardsOnly(async () => ({ kind: 'error', code: 'grounding_unavailable' }));
    expect(failed.events).toEqual([{ type: 'error', code: 'no_key' }, { type: 'done' }]);
  });
});

