import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATA_OPEN } from '../../fence';
import type { KnowledgeEntry } from '../../knowledge/entry';
import { createFakeEmbedder } from '../../knowledge/fake-embedder';
import { createKnowledgeSearch } from '../../knowledge/search';
import type { ChatAccess } from '../access';
import { createGroundingHandler } from './create-grounding-handler';
import { GROUNDING_DEFAULTS } from './grounding-settings';

const SHELF_CARD = {
  id: 'add-shelf-card',
  title: 'Add a shelf card',
  summary: 'Put a new shelf inside a cupboard bay.',
  keywords: ['shelf'],
  steps: { desktop: [{ text: 'Click the bay.' }, { text: 'Press Add shelf.' }], phone: [{ text: 'Tap the bay.' }] },
};

const ENTRIES: KnowledgeEntry[] = [
  { id: 'door-hinge', kind: 'guide', title: 'Change a door hinge', text: 'Open the door panel and pick soft close hinges.', link: '/help/hinges' },
  { id: SHELF_CARD.id, kind: 'how-to', title: SHELF_CARD.title, text: 'Click the bay and press add shelf card.', card: SHELF_CARD },
  { id: 'shelf-add', kind: 'faq', title: 'Add a shelf', text: 'Press the plus on a cupboard bay to add a shelf.' },
];

const OFF_TOPIC = ['weather forecast tomorrow', 'football match score', 'tell me jokes'];
const EXAMPLES = ['Change a door hinge', 'Add a shelf'];

async function handlerFor(chatAccess?: ChatAccess, signedIn = true) {
  const embedder = createFakeEmbedder();
  const rows = await embedder.embedDocuments(ENTRIES.map((entry) => `${entry.title} ${entry.text}`));
  const vectors = new Map(ENTRIES.map((entry, index) => [entry.id, rows[index] ?? []]));
  const search = createKnowledgeSearch({ entries: ENTRIES, vectors, embedder });
  return createGroundingHandler({
    grounding: { search, embedder, appName: 'Zelva', offTopicExamples: OFF_TOPIC, exampleQuestions: EXAMPLES },
    authorize: async () => (signedIn ? { userId: 'u1', planId: 'free' } : null),
    ...(chatAccess ? { chatAccess } : {}),
    log: () => undefined,
  });
}

function ask(question: string, method = 'POST'): Request {
  const init: RequestInit = { method, headers: { 'content-type': 'application/json' } };
  if (method === 'POST') init.body = JSON.stringify({ messages: [{ role: 'user', content: question }] });
  return new Request('http://localhost/api/assistant/ground', init);
}

describe('grounding handler', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('answers with the sources, the fenced entries and the output cap, and calls no provider', async () => {
    const handler = await handlerFor();
    const response = await handler(ask('change a door hinge'));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.kind).toBe('answer');
    expect(body.sources[0]).toEqual({ id: 'door-hinge', title: 'Change a door hinge', kind: 'guide', link: '/help/hinges', score: expect.any(Number) });
    expect(body.system).toContain(DATA_OPEN);
    expect(body.system).toContain('Open the door panel and pick soft close hinges.');
    expect(body.maxOutputTokens).toBe(GROUNDING_DEFAULTS.maxOutputTokens);
    expect(body.cards[0]).toEqual({
      id: 'door-hinge',
      title: 'Change a door hinge',
      kind: 'guide',
      link: '/help/hinges',
      text: 'Open the door panel and pick soft close hinges.',
    });
  });

  it('gives a how-to card its summary and its desktop and phone steps', async () => {
    const handler = await handlerFor();
    const body = await (await handler(ask('add shelf card'))).json();
    expect(body.cards[0]).toEqual({
      id: 'add-shelf-card',
      title: 'Add a shelf card',
      kind: 'how-to',
      text: 'Put a new shelf inside a cupboard bay.',
      steps: { desktop: ['Click the bay.', 'Press Add shelf.'], phone: ['Tap the bay.'] },
    });
  });

  it('gives an off-topic notice with suggestions', async () => {
    const handler = await handlerFor();
    const body = await (await handler(ask('weather forecast tomorrow'))).json();
    expect(body.kind).toBe('notice');
    const notice = body.events.find((event: { type: string }) => event.type === 'notice');
    expect(notice).toMatchObject({ reason: 'off_topic', suggestions: EXAMPLES });
  });

  it('gives a not-found notice', async () => {
    const handler = await handlerFor();
    const body = await (await handler(ask('zzqq xxvv'))).json();
    expect(body.kind).toBe('notice');
    expect(body.events[0]).toMatchObject({ type: 'notice', reason: 'not_found' });
  });

  it('refuses junk before any search', async () => {
    const handler = await handlerFor();
    const body = await (await handler(ask('   '))).json();
    expect(body).toEqual({ kind: 'notice', events: [{ type: 'notice', reason: 'empty', text: 'Please type a question.' }, { type: 'done' }] });
  });

  it('answers a burst with 429 burst', async () => {
    const handler = await handlerFor();
    const statuses: number[] = [];
    for (let index = 0; index <= GROUNDING_DEFAULTS.burstPerMinute; index += 1) {
      statuses.push((await handler(ask(`add a shelf number ${index}`))).status);
    }
    expect(statuses.slice(0, -1).every((status) => status === 200)).toBe(true);
    const last = await handler(ask('add a shelf once more'));
    expect(last.status).toBe(429);
    expect(await last.json()).toEqual({ code: 'burst' });
  });

  it('uses the chat access codes', async () => {
    expect((await (await handlerFor(undefined, false))(ask('add a shelf'))).status).toBe(401);
    const disabled = await (await handlerFor('nobody'))(ask('add a shelf'));
    expect(disabled.status).toBe(403);
    expect(await disabled.json()).toEqual({ code: 'chat_disabled' });
    expect((await (await handlerFor('everyone', false))(ask('add a shelf'))).status).toBe(200);
    expect((await (await handlerFor())(ask('add a shelf', 'GET'))).status).toBe(405);
    const bad = new Request('http://localhost/api/assistant/ground', { method: 'POST', body: '{"messages":[]}' });
    expect((await (await handlerFor())(bad)).status).toBe(400);
  });
});
