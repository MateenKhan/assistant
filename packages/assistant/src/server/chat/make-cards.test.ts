import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_ROWS } from '../../actions/test-rows';
import type { AnswerCard } from '../../card-data/answer-card';
import { PROVIDER_KEY_NAMES } from '../env';
import type { KnowledgeEntry } from '../knowledge/entry';
import { createKnowledgeSearch } from '../knowledge/search';
import { createFakeProvider, type FakeScript } from '../testing/fake-provider';
import { createChatHandler, type ChatHandlerOptions } from './create-chat-handler';
import type { ChatEvent } from './events';

const HINGE: AnswerCard = { id: 'hinge-soft', title: 'Soft close hinge', price: { amount: 180, currency: 'INR' } };
const ENTRIES: KnowledgeEntry[] = [
  { id: 'door-hinge', kind: 'guide', title: 'Change a door hinge', text: 'Open the door panel and pick soft close hinges from the hinge list.', link: '/hinge', answerCard: HINGE },
  { id: 'door-glass', kind: 'guide', title: 'A glass door hinge', text: 'A glass door needs a clip hinge.', answerCard: { id: 'clip', title: 'Clip hinge' } },
];
const MAKES: FakeScript = {
  kind: 'tools',
  chunks: ['Use a soft one.'],
  calls: [{ toolName: 'show_cards', toolCallId: 'c1', input: { cards: [{ page: 'door-hinge', title: 'x', text: 'No noise at night.' }] } }],
};

async function ask(script: FakeScript, extra: Partial<ChatHandlerOptions>, question = 'change the door hinge') {
  const provider = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script });
  const handler = createChatHandler({ chain: [{ provider: 'a' }], providers: [provider], authorize: async () => ({ userId: 'u', planId: 'free' }), log: () => undefined, ...extra });
  const send = async (): Promise<ChatEvent[]> => {
    const response = await handler(new Request('http://test.invalid/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: question }] }) }));
    return (await response.text()).split('\n\n').filter(Boolean).map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as ChatEvent);
  };
  return { events: await send(), send, provider };
}

const grounding = (more: object = {}) => ({ search: createKnowledgeSearch({ entries: ENTRIES }), appName: 'Shop', settings: { repeatWindowMs: 0 }, ...more });
const cardsOf = (events: readonly ChatEvent[]) => events.flatMap((event) => (event.type === 'cards' ? [event.cards] : []));

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', 'planted');
});
afterEach(() => vi.unstubAllEnvs());

describe('a chat where the AI may make cards', () => {
  it('sends them after the words, with price and link from the page of the app', async () => {
    const { events } = await ask(MAKES, { makeCards: true, grounding: grounding() });
    expect(cardsOf(events)).toEqual([[{ ...HINGE, link: '/hinge', text: 'No noise at night.' }]]);
    expect(events.map((event) => event.type).slice(-4)).toEqual(['text', 'cards', 'usage', 'done']);
  });

  it('sends the cards the search picked too, each once', async () => {
    const { events } = await ask(MAKES, { makeCards: true, grounding: grounding({ answerCards: { max: 3 } }) });
    expect(cardsOf(events)).toHaveLength(2);
    expect(cardsOf(events).at(-1)?.map((card) => [card.id, card.text])).toEqual([['hinge-soft', 'No noise at night.'], ['clip', undefined]]);
  });

  it('offers the tool and its rules to the model only when it is switched on', async () => {
    const on = await ask({ kind: 'text', chunks: ['ok'] }, { makeCards: { when: 'Always.' } });
    const off = await ask({ kind: 'text', chunks: ['ok'] }, {});
    const seen = ({ provider }: typeof on) => ({ tools: provider.callOptions[0]?.tools?.map((tool) => tool.name), system: JSON.stringify(provider.callOptions[0]?.prompt[0]) });
    expect(seen(on).tools).toEqual(['show_cards']);
    expect(seen(on).system).toContain('Always.');
    expect(seen(off).tools).toBeUndefined();
    expect(seen(off).system).not.toContain('show_cards');
    expect(cardsOf(on.events)).toEqual([]);
  });

  it('works beside proposed changes, and a card is never taken for a change', async () => {
    const both: FakeScript = { ...MAKES, calls: [...MAKES.calls, { toolName: 'set_width', input: { width: 2400 }, toolCallId: 'w1' }] };
    const { events } = await ask(both, { makeCards: true, actions: { rows: TEST_ROWS } });
    expect(events.filter((event) => ['proposal', 'refused', 'cards'].includes(event.type)).map((event) => event.type)).toEqual(['cards', 'proposal']);
    const onlyCards = await ask(MAKES, { makeCards: true, actions: { rows: TEST_ROWS } });
    expect(onlyCards.events.some((event) => event.type === 'proposal' || event.type === 'refused')).toBe(false);
  });

  it('does not keep such an answer for the next person, because the cards would be missing', async () => {
    const readQuestion = {};
    const set = { makeCards: true as const, memory: {}, grounding: grounding({ readQuestion }) };
    const { events, send } = await ask(MAKES, set);
    expect(cardsOf(events)).toHaveLength(1);
    expect(cardsOf(await send())).toHaveLength(1);
  });

  it('refuses a tool name that is taken', () => {
    expect(() => createChatHandler({ chain: [], makeCards: { toolName: 'set_width' }, actions: { rows: TEST_ROWS } })).toThrow('makeCards: the tool name "set_width" is already used');
  });
});
