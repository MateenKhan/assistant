import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { GroundingReply } from '../transport/server-grounding';
import { createServerGrounding } from '../transport/server-grounding';
import { createBrowserModels } from './browser-models';
import type { ChatEvent, ChatMessage } from './chat-transport';
import { estimateTokens } from '../../question/run-steps';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport, type StreamPart, type StreamRequest, type StreamRunner } from './own-key-transport';

const PLANTED = 'planted-read-value-Q8xT';
const HINDI = 'दरवाज़े का कब्ज़ा कैसे बदलें';
const GROUNDED: GroundingReply = { kind: 'answer', sources: [{ id: 'door-hinge', title: 'Change a door hinge', kind: 'guide' }], system: 'ENTRIES-BLOCK', maxOutputTokens: 600 };
const NOTICE: ChatEvent = { type: 'notice', reason: 'off_topic', text: 'Only Zelva.', suggestions: ['Add a shelf'] };

type Reply = StreamPart[] | Error | 'hang';

let nextDatabase = 0;

async function rig(replies: Reply[], reply: GroundingReply, options: { withKey?: boolean; model?: string; readQuestion?: object | null } = {}) {
  const requests: StreamRequest[] = [];
  const run: StreamRunner = async function* (request) {
    requests.push(request);
    const told = replies.shift() ?? [];
    if (told instanceof Error) throw told;
    if (told === 'hang') {
      await new Promise(() => undefined);
      return;
    }
    yield* told;
  };
  const ground = vi.fn(async (_messages: ChatMessage[], _signal?: AbortSignal, _query?: string) => reply);
  nextDatabase += 1;
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: `read-question-${nextDatabase}` });
  if (options.withKey !== false) await vault.setKey('anthropic', PLANTED);
  const readQuestion = options.readQuestion === null ? {} : { readQuestion: options.readQuestion ?? { about: 'Zelva' } };
  const transport = createOwnKeyTransport(createBrowserModels(vault), { run, ground, system: 'BASE', ...readQuestion });
  const send = async (messages: ChatMessage[]): Promise<ChatEvent[]> => {
    const events: ChatEvent[] = [];
    const sendOptions = options.model ? { provider: 'anthropic', model: options.model } : {};
    for await (const event of transport.send(messages, sendOptions)) events.push(event);
    return events;
  };
  return { requests, ground, send };
}

function text(value: string, inputTokens = 10, outputTokens = 3): StreamPart[] {
  return [{ type: 'text', delta: value }, { type: 'usage', inputTokens, outputTokens }];
}

describe('own key: reading the question first', () => {
  it('reads the Hindi question with the person key, grounds with the English query and answers the question itself', async () => {
    const { requests, ground, send } = await rig([text('QUERY: change a door hinge\nLANGUAGE: Hindi', 40, 9), text('कब्ज़ा बदलें', 300, 20)], GROUNDED);
    const events = await send([{ role: 'user', content: HINDI }]);
    expect(ground).toHaveBeenCalledTimes(1);
    expect(ground.mock.calls[0]?.[2]).toBe('change a door hinge');
    expect(requests).toHaveLength(2);
    expect(requests[0]?.system).toContain('Zelva');
    expect(requests[0]?.messages[0]?.content).toContain(HINDI);
    expect(requests[0]?.providerOptions).toEqual({ anthropic: { thinking: { type: 'disabled' }, effort: 'low' } });
    expect(requests[1]?.messages).toEqual([{ role: 'user', content: HINDI }]);
    expect(requests[1]?.system).toBe('BASE\n\nENTRIES-BLOCK');
    expect(events).toEqual([
      { type: 'sources', sources: GROUNDED.kind === 'answer' ? GROUNDED.sources : [] },
      { type: 'model', provider: 'anthropic', model: 'claude-haiku-5-5' },
      { type: 'text', delta: 'कब्ज़ा बदलें' },
      { type: 'usage', inputTokens: 340, outputTokens: 29 },
      { type: 'done' },
    ]);
  });

  it('costs no call at all without a key', async () => {
    const { requests, ground, send } = await rig([text('QUERY: x\nLANGUAGE: Hindi')], GROUNDED, { withKey: false });
    expect(await send([{ role: 'user', content: HINDI }])).toEqual([{ type: 'error', code: 'no_key' }, { type: 'done' }]);
    expect(requests).toHaveLength(0);
    expect(ground).not.toHaveBeenCalled();
  });

  it('gives claude-opus-5-5 low effort, no thinking switch and a cap its thinking fits in', async () => {
    const { requests, send } = await rig([text('QUERY: change a door hinge\nLANGUAGE: English'), text('Use hinges')], GROUNDED, { model: 'claude-opus-5-5' });
    await send([{ role: 'user', content: 'change a door hinge' }]);
    expect(requests[0]?.providerOptions).toEqual({ anthropic: { effort: 'low' } });
    expect(requests[0]?.maxOutputTokens).toBeGreaterThanOrEqual(4000);
    expect(requests[1]?.providerOptions).toBeUndefined();
    expect(requests[1]?.maxOutputTokens).toBe(600);
  });

  it.each([
    ['a failed call', new Error('down') as Reply],
    ['a reply it cannot parse', text('no idea') as Reply],
  ])('grounds with the question itself after %s', async (_name, reply) => {
    const { ground, send } = await rig([reply, text('Use hinges')], GROUNDED);
    const events = await send([{ role: 'user', content: 'change a door hinge' }]);
    expect(ground.mock.calls[0]).toHaveLength(2);
    expect(events.find((event) => event.type === 'text')).toEqual({ type: 'text', delta: 'Use hinges' });
  });

  it('grounds with the question itself when the reading takes too long, and counts an estimate for it', async () => {
    const { requests, ground, send } = await rig(['hang', text('Use hinges', 300, 20)], GROUNDED, { readQuestion: { timeoutMs: 30 } });
    const events = await send([{ role: 'user', content: 'change a door hinge' }]);
    expect(ground.mock.calls[0]).toHaveLength(2);
    expect(requests).toHaveLength(2);
    const estimate = estimateTokens(`${requests[0]?.system}\n${requests[0]?.messages[0]?.content}`);
    expect(estimate).toBeGreaterThan(100);
    expect(events.slice(-3)).toEqual([{ type: 'text', delta: 'Use hinges' }, { type: 'usage', inputTokens: 300 + estimate, outputTokens: 20 }, { type: 'done' }]);
  });

  it('grounds with the question itself when the reading was stopped for length', async () => {
    const cut: StreamPart[] = [{ type: 'text', delta: 'QUERY: add a shelf\nLANGUAGE: English' }, { type: 'length' }, { type: 'usage', inputTokens: 10, outputTokens: 200 }];
    const { ground, send } = await rig([cut, text('Use hinges', 300, 20)], GROUNDED);
    const events = await send([{ role: 'user', content: 'change a door hinge' }]);
    expect(ground.mock.calls[0]).toHaveLength(2);
    expect(events).toContainEqual({ type: 'usage', inputTokens: 310, outputTokens: 220 });
  });

  it('shows the English notice when the translation was stopped for length, and gives the translation a larger limit', async () => {
    const cut: StreamPart[] = [{ type: 'text', delta: '1. केवल Zelva।\n2. शेल्' }, { type: 'length' }, { type: 'usage', inputTokens: 10, outputTokens: 200 }];
    const { requests, send } = await rig([text('QUERY: weather\nLANGUAGE: Tamil'), cut], { kind: 'notice', events: [NOTICE, { type: 'done' }] });
    expect(await send([{ role: 'user', content: 'நாளை வானிலை' }])).toEqual([NOTICE, { type: 'done' }]);
    expect(requests[0]?.maxOutputTokens).toBe(200);
    expect(requests[1]?.maxOutputTokens).toBeGreaterThanOrEqual(3000);
  });

  it('never shows the length mark of an answer as an event', async () => {
    const answer: StreamPart[] = [{ type: 'text', delta: 'Use' }, { type: 'length' }, { type: 'usage', inputTokens: 5, outputTokens: 600 }];
    const { send } = await rig([answer], GROUNDED, { readQuestion: null });
    expect((await send([{ role: 'user', content: 'change a door hinge' }])).map((event) => event.type)).toEqual(['sources', 'model', 'text', 'usage', 'done']);
  });

  it('translates a notice for a Hindi question and leaves an English one alone', async () => {
    const hindi = await rig([text('QUERY: weather\nLANGUAGE: Hindi'), text('1. केवल Zelva।\n2. शेल्फ़ जोड़ें')], { kind: 'notice', events: [NOTICE, { type: 'done' }] });
    expect(await hindi.send([{ role: 'user', content: 'कल मौसम' }])).toEqual([
      { type: 'notice', reason: 'off_topic', text: 'केवल Zelva।', suggestions: ['शेल्फ़ जोड़ें'] },
      { type: 'done' },
    ]);
    expect(hindi.requests).toHaveLength(2);
    const english = await rig([text('QUERY: weather\nLANGUAGE: English')], { kind: 'notice', events: [NOTICE, { type: 'done' }] });
    expect(await english.send([{ role: 'user', content: 'weather' }])).toEqual([NOTICE, { type: 'done' }]);
    expect(english.requests).toHaveLength(1);
    const broken = await rig([text('QUERY: weather\nLANGUAGE: Hindi'), new Error('down')], { kind: 'notice', events: [NOTICE, { type: 'done' }] });
    expect(await broken.send([{ role: 'user', content: 'कल मौसम' }])).toEqual([NOTICE, { type: 'done' }]);
  });

  it('makes one call and grounds with two arguments when the option is not set', async () => {
    const { requests, ground, send } = await rig([text('Use hinges', 5, 2)], GROUNDED, { readQuestion: null });
    const events = await send([{ role: 'user', content: 'change a door hinge' }]);
    expect(requests).toHaveLength(1);
    expect(ground.mock.calls[0]).toHaveLength(2);
    expect(events).toContainEqual({ type: 'usage', inputTokens: 5, outputTokens: 2 });
  });
});

describe('server grounding request', () => {
  const answer = { kind: 'answer', sources: [{ id: 's', title: 'Add a shelf', kind: 'faq' }], system: 'ENTRIES', maxOutputTokens: 600 };

  function replying() {
    return vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(answer), { status: 200 }));
  }

  it('sends the query beside the messages, and leaves it out when there is none or it is not valid', async () => {
    const messages = [{ role: 'user' as const, content: HINDI }];
    const fetch = replying();
    const ground = createServerGrounding({ url: '/g', fetch });
    await ground(messages, undefined, 'change a door hinge');
    await ground(messages);
    await ground(messages, undefined, 'a'.repeat(301));
    const bodies = fetch.mock.calls.map((call) => JSON.parse(String(call[1]?.body)) as unknown);
    expect(bodies).toEqual([{ messages, query: 'change a door hinge' }, { messages }, { messages }]);
  });
});
