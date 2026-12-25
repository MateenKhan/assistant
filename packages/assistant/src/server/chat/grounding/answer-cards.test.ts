import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerCard } from '../../../card-data/answer-card';
import { PROVIDER_KEY_NAMES } from '../../env';
import type { Embedder } from '../../knowledge/embedder';
import { cardToEntry, validateEntries, type KnowledgeEntry } from '../../knowledge/entry';
import { createFakeEmbedder } from '../../knowledge/fake-embedder';
import { createKnowledgeSearch } from '../../knowledge/search';
import { createFakeProvider } from '../../testing/fake-provider';
import { createChatHandler } from '../create-chat-handler';
import type { ChatEvent } from '../events';
import { ANSWER_CARDS_MAX, answerCardsFor, howToCard, type AnswerCardsOptions } from './answer-cards';
import { createGroundingHandler } from './create-grounding-handler';

const PLANTED = ['planted', 'cards', 'value', 'c7'].join('-');
const CARD_ONLY = 'SKU-CARD-ONLY-77';

const HINGE_CARD: AnswerCard = {
  id: 'hinge-soft',
  kind: 'product',
  title: 'Soft close hinge',
  price: { amount: 180, currency: 'INR' },
  data: { sku: CARD_ONLY },
};

const ENTRIES: KnowledgeEntry[] = [
  { id: 'door-hinge', kind: 'guide', title: 'Change a door hinge', text: 'Open the door panel and pick soft close hinges from the hinge list.', answerCard: HINGE_CARD },
  { id: 'shelf-add', kind: 'faq', title: 'Add a shelf', text: 'Press the plus on a cupboard bay to add a shelf at any height.' },
];

const GUIDE = cardToEntry({
  id: 'save',
  title: 'Save a design',
  summary: 'Keep your design in a file.',
  keywords: ['save'],
  steps: { desktop: [{ text: 'Click Save' }], phone: [{ text: 'Tap Save' }] },
});

async function rig(answerCards: AnswerCardsOptions | undefined, entries: KnowledgeEntry[] = ENTRIES) {
  const inner = createFakeEmbedder();
  let questionsEmbedded = 0;
  const embedder: Embedder = {
    model: inner.model,
    embedDocuments: (texts) => inner.embedDocuments(texts),
    async embedQuery(text) {
      questionsEmbedded += 1;
      return inner.embedQuery(text);
    },
  };
  const rows = await inner.embedDocuments(entries.map((entry) => `${entry.title} ${entry.text}`));
  const search = createKnowledgeSearch({ entries, vectors: new Map(entries.map((entry, index) => [entry.id, rows[index] ?? []])), embedder });
  const provider = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script: { kind: 'text', chunks: ['Use', ' hinges'] } });
  const logs: string[] = [];
  const shared = {
    authorize: async () => ({ userId: 'u1', planId: 'free' }),
    log: (line: string) => void logs.push(line),
    grounding: { search, embedder, appName: 'Cupboard Studio', settings: { repeatWindowMs: 0 }, ...(answerCards ? { answerCards } : {}) },
  };
  return {
    chat: createChatHandler({ ...shared, chain: [{ provider: 'a' }], providers: [provider] }),
    ground: createGroundingHandler(shared),
    provider,
    logs,
    embedded: () => questionsEmbedded,
  };
}

function ask(question: string): Request {
  return new Request('http://test.invalid/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: question }] }),
  });
}

async function eventsOf(response: Response): Promise<ChatEvent[]> {
  expect(response.status).toBe(200);
  return (await response.text())
    .split('\n\n')
    .filter((chunk) => chunk.trim() !== '')
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as ChatEvent);
}

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', PLANTED);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('cards chosen by the search', () => {
  it('sends the card of the entry it found before the words, with one question embedded and one model call', async () => {
    const { chat, provider, embedded } = await rig({});
    const events = await eventsOf(await chat(ask('change a door hinge')));
    expect(events.map((event) => event.type).slice(0, 2)).toEqual(['sources', 'cards']);
    expect(events[1]).toEqual({ type: 'cards', cards: [HINGE_CARD] });
    expect(embedded()).toBe(1);
    expect(provider.calls).toBe(1);
  });

  it('never puts anything of a card in the prompt', async () => {
    const { chat, provider } = await rig({});
    await eventsOf(await chat(ask('change a door hinge')));
    const prompt = JSON.stringify(provider.callOptions);
    expect(prompt).toContain('soft close hinges');
    expect(prompt).not.toContain(CARD_ONLY);
    expect(prompt).not.toContain('INR');
  });

  it('is off until the app switches it on', async () => {
    const { chat, ground } = await rig(undefined);
    expect((await eventsOf(await chat(ask('change a door hinge')))).some((event) => event.type === 'cards')).toBe(false);
    expect(await (await ground(ask('change a door hinge'))).json()).not.toHaveProperty('answerCards');
  });

  it('sends no card with a question nothing covers', async () => {
    const { chat } = await rig({});
    const events = await eventsOf(await chat(ask('zzqq xxyy')));
    expect(events[0]?.type).toBe('notice');
    expect(events.some((event) => event.type === 'cards')).toBe(false);
  });

  it('gives the cards to a browser that answers with its own key', async () => {
    const { ground, provider } = await rig({});
    expect(await (await ground(ask('change a door hinge'))).json()).toMatchObject({ kind: 'answer', answerCards: [HINGE_CARD] });
    expect(provider.calls).toBe(0);
  });
});

describe('answerCardsFor', () => {
  const many = Array.from({ length: 5 }, (_, index): KnowledgeEntry => ({ id: `e${index}`, kind: 'faq', title: `T${index}`, text: 'x', answerCard: { id: `c${index}`, title: `C${index}` } }));

  it('keeps the order of the search and stops at the most the app wants', () => {
    expect(answerCardsFor({}, many, () => undefined).map((card) => card.id)).toEqual(['c0', 'c1', 'c2']);
    expect(ANSWER_CARDS_MAX).toBe(3);
    expect(answerCardsFor({ max: 1 }, many, () => undefined)).toHaveLength(1);
    expect(answerCardsFor({ max: 0 }, many, () => undefined)).toEqual([]);
  });

  it('leaves out a broken card and one whose maker fails, and says so without the content', () => {
    const logs: string[] = [];
    const of = (entry: KnowledgeEntry): AnswerCard => {
      if (entry.id === 'e0') throw new TypeError('private words');
      return entry.id === 'e1' ? ({ id: 'bad' } as AnswerCard) : { id: entry.id, title: entry.title };
    };
    expect(answerCardsFor({ of, max: 9 }, many, (line) => void logs.push(line)).map((card) => card.id)).toEqual(['e2', 'e3', 'e4']);
    expect(logs).toEqual(['assistant chat: answerCards failed TypeError', 'assistant chat: 1 cards left out, checkCards says why']);
  });

  it('makes a card of a how-to guide, with the steps for both devices', () => {
    expect(howToCard({ ...GUIDE, link: '/guides/save' })).toEqual({
      id: 'save',
      kind: 'how-to',
      title: 'Save a design',
      text: 'Keep your design in a file.',
      steps: { desktop: ['Click Save'], phone: ['Tap Save'] },
      link: '/guides/save',
    });
    expect(howToCard(ENTRIES[0]!)).toBeNull();
  });
});

describe('an entry with a card', () => {
  it('is checked with the rest of the entries', () => {
    expect(validateEntries(ENTRIES).problems).toEqual([]);
    const broken = [{ ...ENTRIES[0], answerCard: { id: 'x', title: 'X', link: 'javascript:alert(1)' } }];
    expect(validateEntries(broken)).toEqual({
      entries: [],
      problems: [{ id: 'door-hinge', field: 'answerCard', message: 'card.link is not an address a card may open' }],
    });
  });
});
