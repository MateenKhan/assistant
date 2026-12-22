import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CallGate } from '../../call-gate';
import { PROVIDER_KEY_NAMES } from '../../env';
import { DATA_CLOSE, DATA_OPEN } from '../../fence';
import type { Embedder } from '../../knowledge/embedder';
import type { KnowledgeEntry } from '../../knowledge/entry';
import { createFakeEmbedder } from '../../knowledge/fake-embedder';
import { createKnowledgeSearch } from '../../knowledge/search';
import { createFakeProvider } from '../../testing/fake-provider';
import { createChatHandler, type ChatHandlerOptions } from '../create-chat-handler';
import type { ChatEvent } from '../events';
import { GROUNDING_DEFAULTS, type GroundingMiss, type GroundingOptions } from './grounding-settings';

const PLANTED = ['planted', 'grounding', 'value', 'q7'].join('-');
const SIGNED_IN = async () => ({ userId: 'u1', planId: 'free' });

const ENTRIES: KnowledgeEntry[] = [
  {
    id: 'door-hinge',
    kind: 'guide',
    title: 'Change a door hinge',
    text: 'Open the door panel and pick soft close hinges from the hinge list.',
    link: '/help/hinges',
  },
  { id: 'shelf-add', kind: 'faq', title: 'Add a shelf', text: 'Press the plus on a cupboard bay to add a shelf at any height.' },
  { id: 'save-file', kind: 'how-to', title: 'Save a design file', text: 'Use the save button to download a design file.' },
];

const OFF_TOPIC = ['weather forecast tomorrow', 'football match score', 'tell me jokes'];
const EXAMPLES = ['Change a door hinge', 'Add a shelf', 'Save a design file', 'Move a cupboard'];
const ANSWERABLE = 'change a door hinge';

type Counting = Embedder & { queries: string[]; documents: string[][] };

function countingEmbedder(failQueries = false): Counting {
  const inner = createFakeEmbedder();
  const queries: string[] = [];
  const documents: string[][] = [];
  return {
    model: inner.model,
    queries,
    documents,
    async embedDocuments(texts) {
      documents.push([...texts]);
      return inner.embedDocuments(texts);
    },
    async embedQuery(text) {
      queries.push(text);
      if (failQueries) throw new Error('embedding service down');
      return inner.embedQuery(text);
    },
  };
}

async function entryVectors(): Promise<Map<string, ArrayLike<number>>> {
  const rows = await createFakeEmbedder().embedDocuments(ENTRIES.map((entry) => `${entry.title} ${entry.text}`));
  return new Map(ENTRIES.map((entry, index) => [entry.id, rows[index] ?? []]));
}

type Rig = {
  handler: (request: Request) => Promise<Response>;
  provider: ReturnType<typeof createFakeProvider>;
  embedder: Counting;
  beforeCall: ReturnType<typeof vi.fn>;
  afterCall: ReturnType<typeof vi.fn>;
  misses: GroundingMiss[];
};

async function rig(grounding: Partial<GroundingOptions> = {}, extra: Partial<ChatHandlerOptions> = {}, failQueries = false): Promise<Rig> {
  const embedder = countingEmbedder(failQueries);
  const search = createKnowledgeSearch({ entries: ENTRIES, vectors: await entryVectors(), embedder });
  const provider = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script: { kind: 'text', chunks: ['Use', ' hinges'] } });
  const beforeCall = vi.fn(async () => ({ allowed: true as const, remaining: 5 }));
  const afterCall = vi.fn(async () => ({ credits: 2 }));
  const gate: CallGate = { beforeCall, afterCall };
  const misses: GroundingMiss[] = [];
  const handler = createChatHandler({
    chain: [{ provider: 'a' }],
    providers: [provider],
    authorize: SIGNED_IN,
    gate,
    log: () => {},
    grounding: {
      search,
      embedder,
      appName: 'Cupboard Studio',
      offTopicExamples: OFF_TOPIC,
      exampleQuestions: EXAMPLES,
      onMiss: (miss) => misses.push(miss),
      ...grounding,
    },
    ...extra,
  });
  return { handler, provider, embedder, beforeCall, afterCall, misses };
}

function ask(question: string): Request {
  return new Request('http://test.invalid/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: question }] }),
  });
}

function parseEvents(text: string): ChatEvent[] {
  return text
    .split('\n\n')
    .filter((chunk) => chunk.trim() !== '')
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as ChatEvent);
}

async function eventsOf(response: Response): Promise<ChatEvent[]> {
  expect(response.status).toBe(200);
  return parseEvents(await response.text());
}

function systemOf(options: { prompt: readonly { role: string; content: unknown }[] }): string {
  return options.prompt
    .filter((message) => message.role === 'system')
    .map((message) => String(message.content))
    .join('\n');
}

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', PLANTED);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('grounding shape check', () => {
  it.each([
    ['empty', '   \n\t '],
    ['empty', '?!... ---'],
    ['too_long', 'a'.repeat(GROUNDING_DEFAULTS.maxChars + 1)],
  ])('answers a %s notice for %j with no gate call and no model call', async (reason, question) => {
    const { handler, provider, beforeCall, afterCall } = await rig();
    const events = await eventsOf(await handler(ask(question)));
    expect(events[0]).toMatchObject({ type: 'notice', reason });
    expect(events.at(-1)).toEqual({ type: 'done' });
    expect(beforeCall).not.toHaveBeenCalled();
    expect(afterCall).not.toHaveBeenCalled();
    expect(provider.calls).toBe(0);
  });

  it('lets a question in any script through: letters are not only a to z', async () => {
    const { handler, embedder } = await rig();
    const events = await eventsOf(await handler(ask('दरवाज़ा कैसे बदलें')));
    expect(events.find((event) => event.type === 'notice' && event.reason === 'empty')).toBeUndefined();
    expect(embedder.queries).toEqual(['दरवाज़ा कैसे बदलें']);
  });

  it('answers a repeat notice for the same question within the window, ignoring case and spaces', async () => {
    const { handler, provider, beforeCall } = await rig();
    await eventsOf(await handler(ask(ANSWERABLE)));
    const events = await eventsOf(await handler(ask('  CHANGE a   door Hinge ')));
    expect(events.map((event) => event.type)).toEqual(['notice', 'done']);
    expect(events[0]).toMatchObject({ type: 'notice', reason: 'repeat' });
    expect(beforeCall).toHaveBeenCalledTimes(1);
    expect(provider.calls).toBe(1);
  });

  it('asks again once the repeat window has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { handler, provider } = await rig();
      await eventsOf(await handler(ask(ANSWERABLE)));
      vi.setSystemTime(Date.now() + GROUNDING_DEFAULTS.repeatWindowMs + 1);
      await eventsOf(await handler(ask(ANSWERABLE)));
      expect(provider.calls).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('grounding burst limit', () => {
  it('answers 429 burst on the sixth question in a minute and never calls the gate for it', async () => {
    const { handler, beforeCall, provider } = await rig();
    const statuses: number[] = [];
    for (let n = 1; n <= GROUNDING_DEFAULTS.burstPerMinute; n += 1) {
      const response = await handler(ask(`${ANSWERABLE} number ${n}`));
      statuses.push(response.status);
      await response.text();
    }
    const sixth = await handler(ask(`${ANSWERABLE} number six`));
    expect(statuses).toEqual([200, 200, 200, 200, 200]);
    expect(sixth.status).toBe(429);
    expect(await sixth.json()).toEqual({ code: 'burst' });
    expect(beforeCall).toHaveBeenCalledTimes(5);
    expect(provider.calls).toBe(5);
  });

  it('keeps each identity apart', async () => {
    let user = 'u1';
    const { handler } = await rig({}, { authorize: async () => ({ userId: user, planId: 'free' }) });
    for (let n = 1; n <= 5; n += 1) await (await handler(ask(`${ANSWERABLE} ${n}`))).text();
    user = 'u2';
    expect((await handler(ask(`${ANSWERABLE} again`))).status).toBe(200);
  });
});

describe('grounding misses', () => {
  it('answers off_topic with suggestions, no model call, no charge, no daily question used, and tells onMiss', async () => {
    const { handler, provider, beforeCall, afterCall, misses } = await rig();
    const events = await eventsOf(await handler(ask('weather forecast tomorrow')));
    expect(events.map((event) => event.type)).toEqual(['notice', 'done']);
    const notice = events[0];
    expect(notice).toMatchObject({ type: 'notice', reason: 'off_topic', suggestions: EXAMPLES.slice(0, 3) });
    expect(notice?.type === 'notice' && notice.text).toContain('Cupboard Studio');
    expect(provider.calls).toBe(0);
    expect(afterCall).not.toHaveBeenCalled();
    expect(beforeCall).not.toHaveBeenCalled();
    expect(misses).toEqual([expect.objectContaining({ question: 'weather forecast tomorrow', reason: 'off_topic' })]);
  });

  it('answers not_found with the closest keyword entries as sources, no model call, no charge, no daily question used, and tells onMiss', async () => {
    const { handler, provider, beforeCall, afterCall, misses } = await rig();
    const events = await eventsOf(await handler(ask('print shelf invoices quarterly yearly')));
    expect(events.map((event) => event.type)).toEqual(['notice', 'sources', 'done']);
    expect(events[0]).toMatchObject({ type: 'notice', reason: 'not_found' });
    expect(events[1]).toEqual({ type: 'sources', sources: [{ id: 'shelf-add', title: 'Add a shelf', kind: 'faq' }] });
    expect(provider.calls).toBe(0);
    expect(afterCall).not.toHaveBeenCalled();
    expect(beforeCall).not.toHaveBeenCalled();
    expect(misses).toHaveLength(1);
    expect(misses[0]).toMatchObject({ reason: 'not_found', closest: [{ id: 'shelf-add', title: 'Add a shelf' }] });
  });

  it('offers "Did you mean" questions on not_found when the site suggests some, given the question and the closest entries', async () => {
    const asked: { question: string; closest: string[] }[] = [];
    const suggest = async (question: string, closest: readonly { entry: KnowledgeEntry }[]) => {
      asked.push({ question, closest: closest.map((match) => match.entry.id) });
      return ['What can Add a shelf do?', 'How do I save a design file?', 'Third', 'Fourth'];
    };
    const { handler, provider, beforeCall } = await rig({ suggest });
    const events = await eventsOf(await handler(ask('print shelf invoices quarterly yearly')));
    const notice = events[0];
    expect(notice).toMatchObject({
      type: 'notice',
      reason: 'not_found',
      suggestions: ['What can Add a shelf do?', 'How do I save a design file?', 'Third'],
    });
    expect(notice?.type === 'notice' && notice.text).toContain('Did you mean');
    expect(asked).toEqual([{ question: 'print shelf invoices quarterly yearly', closest: ['shelf-add'] }]);
    expect(provider.calls).toBe(0);
    expect(beforeCall).not.toHaveBeenCalled();
  });

  it('keeps the plain not_found note when the site suggests nothing or its suggest fails', async () => {
    for (const suggest of [async () => [], async () => Promise.reject(new Error('down'))]) {
      const { handler } = await rig({ suggest });
      const events = await eventsOf(await handler(ask('print shelf invoices quarterly yearly')));
      expect(events[0]).toMatchObject({ type: 'notice', reason: 'not_found' });
      expect(events[0]).not.toHaveProperty('suggestions');
      expect(events[0]?.type === 'notice' && events[0].text).not.toContain('Did you mean');
    }
  });

  it('does not call a question off-topic when the best entry is as close as the off-topic example', async () => {
    const hinge = ENTRIES[0]!;
    const { handler, provider, misses } = await rig({ offTopicExamples: [`${hinge.title} ${hinge.text}`] });
    const events = await eventsOf(await handler(ask(ANSWERABLE)));
    expect(events.find((event) => event.type === 'notice')).toBeUndefined();
    expect(provider.calls).toBe(1);
    expect(misses).toEqual([]);
  });
});

describe('grounded answers', () => {
  it('sends sources before any text, fences the entries in the system prompt and caps the output', async () => {
    const { handler, provider, afterCall } = await rig();
    const events = await eventsOf(await handler(ask(ANSWERABLE)));
    expect(events[0]).toEqual({
      type: 'sources',
      sources: [{ id: 'door-hinge', title: 'Change a door hinge', link: '/help/hinges', kind: 'guide', score: expect.any(Number) }],
    });
    const firstText = events.findIndex((event) => event.type === 'text');
    expect(firstText).toBeGreaterThan(0);
    expect(events.at(-1)).toEqual({ type: 'done' });
    const call = provider.callOptions[0]!;
    const system = systemOf(call);
    const open = system.indexOf(DATA_OPEN);
    const entry = system.indexOf('Open the door panel and pick soft close hinges');
    const close = system.indexOf(DATA_CLOSE);
    expect(open).toBeGreaterThanOrEqual(0);
    expect(entry).toBeGreaterThan(open);
    expect(close).toBeGreaterThan(entry);
    expect(system).toMatch(/only from/i);
    expect(system).toMatch(/price/i);
    expect(call.maxOutputTokens).toBe(GROUNDING_DEFAULTS.maxOutputTokens);
    expect(afterCall).toHaveBeenCalledTimes(1);
  });

  it('takes the output cap and the number of sources from the settings', async () => {
    const { handler, provider } = await rig({ settings: { maxOutputTokens: 123, answerTopK: 1 } });
    const events = await eventsOf(await handler(ask('add a shelf or change a door hinge')));
    const sources = events[0];
    expect(sources?.type === 'sources' && sources.sources.length).toBe(1);
    expect(provider.callOptions[0]?.maxOutputTokens).toBe(123);
  });

  it('embeds the question exactly once per request and the off-topic examples once in all', async () => {
    const { handler, embedder } = await rig();
    await eventsOf(await handler(ask(ANSWERABLE)));
    expect(embedder.queries).toEqual([ANSWERABLE]);
    await eventsOf(await handler(ask('add a shelf')));
    await eventsOf(await handler(ask('weather forecast tomorrow')));
    expect(embedder.queries).toEqual([ANSWERABLE, 'add a shelf', 'weather forecast tomorrow']);
    expect(embedder.documents).toEqual([OFF_TOPIC]);
  });

  it('still answers from keywords when embedding the question fails', async () => {
    const { handler, provider, embedder } = await rig({}, {}, true);
    const events = await eventsOf(await handler(ask(ANSWERABLE)));
    expect(events[0]).toMatchObject({ type: 'sources', sources: [{ id: 'door-hinge' }] });
    expect(provider.calls).toBe(1);
    expect(embedder.queries).toEqual([ANSWERABLE]);
  });
});

describe('off-topic by meaning', () => {
  it('calls a question off-topic when even the closest entry is under the off-topic floor', async () => {
    const { handler, provider, misses } = await rig({ offTopicExamples: [], settings: { offTopicFloor: 0.99 } });
    const events = await eventsOf(await handler(ask(ANSWERABLE)));
    expect(events[0]).toMatchObject({ type: 'notice', reason: 'off_topic' });
    expect(provider.calls).toBe(0);
    expect(misses).toEqual([expect.objectContaining({ reason: 'off_topic' })]);
  });

  it('trusts a search that marks its result as on topic', async () => {
    const embedder = countingEmbedder();
    const inner = createKnowledgeSearch({ entries: ENTRIES, vectors: await entryVectors(), embedder });
    const search = { search: async (...args: Parameters<typeof inner.search>) => ({ ...(await inner.search(...args)), onTopic: true }) };
    const { handler, provider } = await rig({ search, embedder, settings: { offTopicFloor: 0.99 } });
    const events = await eventsOf(await handler(ask(ANSWERABLE)));
    expect(events.find((event) => event.type === 'notice')).toBeUndefined();
    expect(provider.calls).toBe(1);
  });

  it('embeds the off-topic examples as questions when asked to', async () => {
    const { handler, embedder } = await rig({ offTopicExamplesAs: 'query' });
    await eventsOf(await handler(ask('weather forecast tomorrow')));
    expect(embedder.documents).toEqual([]);
    expect(embedder.queries).toEqual(expect.arrayContaining(['weather forecast tomorrow', ...OFF_TOPIC]));
  });

  it('tells the model to answer in the language and script of the question', async () => {
    const { handler, provider } = await rig();
    await eventsOf(await handler(ask(ANSWERABLE)));
    expect(systemOf(provider.callOptions[0]!)).toMatch(/same language and script/i);
  });
});

