import type { SchemaNode } from '../browser/chats/chat-schema';
import { schemaProblems } from '../browser/chats/schema-read';
import type { AnswerCard, CardAction, CardFact, CardTone } from './answer-card';

export type KnownPage = { readonly id: string; readonly link?: string; readonly card?: AnswerCard };

export type MakeCardsOptions = { readonly max?: number; readonly when?: string; readonly toolName?: string };

export type MakeCardsSettings = Required<MakeCardsOptions>;

export type CardsTool = { readonly name: string; readonly description: string; readonly schema: SchemaNode };

export const MAKE_CARDS_DEFAULTS: MakeCardsSettings = { max: 3, when: '', toolName: 'show_cards' };

type GivenCard = {
  readonly page?: string;
  readonly tone?: CardTone;
  readonly tag?: string;
  readonly title: string;
  readonly text?: string;
  readonly note?: string;
  readonly facts?: readonly { readonly label: string; readonly value: string }[];
  readonly steps?: readonly string[];
  readonly ask?: readonly string[];
};

const MOST_CHARS = { tag: 40, title: 120, text: 600, note: 200, label: 60, value: 120, step: 300, ask: 120 } as const;
const MOST_ITEMS = { facts: 8, steps: 12, ask: 3 } as const;

const words = (description: string): SchemaNode => ({ type: 'string', pattern: '\\S', description });
const list = (items: SchemaNode, description: string): SchemaNode => ({ type: 'array', items, description });

const GIVEN_CARD: SchemaNode = {
  type: 'object',
  properties: {
    page: words('The id of the knowledge entry the card is about.'),
    tone: { type: 'string', enum: ['plain', 'good', 'waiting', 'danger'], description: 'danger for a warning, waiting for something to watch, good for something done.' },
    tag: words('One to three words above the title.'),
    title: words('A short title.'),
    text: words('One or two sentences.'),
    note: words('A quiet line under the rest.'),
    facts: list({ type: 'object', properties: { label: words('The name of the fact.'), value: words('The fact.') }, required: ['label', 'value'] }, 'Short facts, such as a size.'),
    steps: list(words('One step.'), 'Steps to follow, in order.'),
    ask: list(words('A question.'), 'Questions the person may want to ask next.'),
  },
  required: ['title'],
};

const GIVEN_CARDS: SchemaNode = { type: 'object', properties: { cards: { type: 'array', items: GIVEN_CARD } }, required: ['cards'] };

export function makeCardsSettings(options: MakeCardsOptions | true, taken: ReadonlySet<string> = new Set()): MakeCardsSettings {
  const settings = options === true ? MAKE_CARDS_DEFAULTS : { ...MAKE_CARDS_DEFAULTS, ...options };
  if (taken.has(settings.toolName)) throw new Error(`makeCards: the tool name "${settings.toolName}" is already used by another tool. Set makeCards.toolName.`);
  return settings;
}

export function cardsTool(settings: MakeCardsSettings): CardsTool {
  return { name: settings.toolName, description: 'Shows cards under your answer.', schema: GIVEN_CARDS };
}

export function makeCardsPrompt({ toolName, max, when }: MakeCardsSettings): string {
  return [
    `Cards: an answer may also have cards, shown under your words by the tool ${toolName}. Use it for a thing with its facts, for steps to follow, for options side by side, or for a warning.`,
    `First write one to three sentences, then call ${toolName} once with at most ${max} cards. Do not write in words what a card already shows.`,
    'Make no card when a sentence is enough.',
    'If a card is about a knowledge entry, put the id of that entry in "page". The app then adds its own picture, price and link.',
    'Never write a price, an address or a picture in a card. Use only facts you were given.',
    'Write every text of a card in the language of the answer, without Markdown.',
    ...(when.trim() === '' ? [] : [when.trim()]),
  ].join('\n');
}

function cut(text: string, most: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= most ? clean : `${clean.slice(0, most - 1).trimEnd()}…`;
}

function givenOf(inputs: readonly unknown[]): GivenCard[] {
  return inputs.flatMap((input) => {
    const cards = typeof input === 'object' && input !== null ? (input as { cards?: unknown }).cards : undefined;
    return Array.isArray(cards) ? cards.filter((card): card is GivenCard => schemaProblems(GIVEN_CARD, card, 1).length === 0) : [];
  });
}

function questionsOf(card: GivenCard): CardAction[] {
  return (card.ask ?? []).slice(0, MOST_ITEMS.ask).map((question, at) => {
    const text = cut(question, MOST_CHARS.ask);
    return { id: `ask-${at + 1}`, label: text, ask: text };
  });
}

function wordsOf(card: GivenCard): Partial<AnswerCard> {
  const facts: CardFact[] = (card.facts ?? []).slice(0, MOST_ITEMS.facts).map(({ label, value }) => ({ label: cut(label, MOST_CHARS.label), value: cut(value, MOST_CHARS.value) }));
  const steps = (card.steps ?? []).slice(0, MOST_ITEMS.steps).map((step) => cut(step, MOST_CHARS.step));
  return {
    ...(card.tone ? { tone: card.tone } : {}),
    ...(card.tag ? { tag: cut(card.tag, MOST_CHARS.tag) } : {}),
    ...(card.text ? { text: cut(card.text, MOST_CHARS.text) } : {}),
    ...(card.note ? { note: cut(card.note, MOST_CHARS.note) } : {}),
    ...(facts.length > 0 ? { facts } : {}),
    ...(steps.length > 0 ? { steps } : {}),
  };
}

function cardOf(given: GivenCard, page: KnownPage | undefined, id: string): AnswerCard {
  const own = page?.card;
  const link = own?.link ?? page?.link;
  const actions = [...(own?.actions ?? []), ...questionsOf(given)];
  return {
    id,
    title: cut(given.title, MOST_CHARS.title),
    ...(link === undefined ? {} : { link }),
    ...own,
    ...wordsOf(given),
    ...(actions.length > 0 ? { actions } : {}),
  };
}

export function madeCards(inputs: readonly unknown[], pages: readonly KnownPage[], settings: MakeCardsSettings): AnswerCard[] {
  const cards = givenOf(inputs).slice(0, Math.max(0, settings.max));
  const made = cards.map((given, at) => cardOf(given, pages.find((page) => page.id === given.page), `made-${at + 1}`));
  return made.filter((card, at) => made.findIndex((other) => other.id === card.id) === at);
}

export function joinCards(made: readonly AnswerCard[], picked: readonly AnswerCard[]): AnswerCard[] {
  return [...made, ...picked.filter((card) => !made.some((other) => other.id === card.id))];
}

export function pagesOf(sources: readonly { readonly id: string; readonly link?: string }[], cards: readonly AnswerCard[]): KnownPage[] {
  return sources.map(({ id, link }) => {
    const card = cards.find((one) => one.id === id || (link !== undefined && one.link === link));
    return { id, ...(link === undefined ? {} : { link }), ...(card ? { card } : {}) };
  });
}
