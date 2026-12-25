import type { SchemaNode } from '../browser/chats/chat-schema';

const NOT_EMPTY = '\\S';
const NAME: SchemaNode = { type: 'string', pattern: NOT_EMPTY };

const TEXT: SchemaNode = {
  type: ['string', 'object'],
  description: 'Plain text, or {key, values} that names a string in a language file.',
  pattern: NOT_EMPTY,
  properties: { key: NAME, values: { type: 'object', additionalProperties: { type: ['string', 'number'] } } },
  required: ['key'],
  additionalProperties: false,
};

const TEXTS: SchemaNode = { type: 'array', items: TEXT };

function record(description: string, properties: Record<string, SchemaNode>, required: readonly string[]): SchemaNode {
  return { type: 'object', description, properties, required, additionalProperties: false };
}

const ACTION = record(
  'A button of the card.',
  {
    id: NAME,
    label: TEXT,
    icon: { type: 'string', description: 'The name of an icon of the library.' },
    main: { type: 'boolean', description: 'True on the one button most people want.' },
    ask: { ...TEXT, description: 'A question the button asks in the chat.' },
    link: { ...NAME, description: 'An address the button opens.' },
    data: { description: 'Anything the app needs to act on the press.' },
  },
  ['id', 'label'],
);

export const CARD_SCHEMA: SchemaNode & { readonly $schema: string; readonly $id: string; readonly title: string } = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://assistant.jugaaadi.com/schema/answer-card-1.json',
  title: 'Answer card',
  ...record(
    'A card shown under an answer. Everything but id and title may be left out.',
    {
      id: NAME,
      kind: { ...NAME, description: 'The kind of card in the words of the app, such as product, how-to or warning.' },
      tone: { enum: ['plain', 'good', 'waiting', 'danger'] },
      tag: { ...TEXT, description: 'A few words above the title.' },
      title: TEXT,
      trail: { ...TEXTS, description: 'The way to a place, one name per step.' },
      text: TEXT,
      note: { ...TEXT, description: 'A quiet line under the rest.' },
      picture: record('A picture.', { src: NAME, alt: TEXT }, ['src']),
      price: record(
        'A price. The amount is a number and the currency its three-letter code, so it is written in the way of the language shown.',
        { amount: { type: 'number', minimum: 0 }, currency: { type: 'string', pattern: '^[A-Z]{3}$' }, was: { type: 'number', minimum: 0 }, per: TEXT },
        ['amount', 'currency'],
      ),
      facts: { type: 'array', items: record('One fact.', { label: TEXT, value: TEXT }, ['label', 'value']) },
      changes: { type: 'array', items: record('One value that changes.', { label: TEXT, before: TEXT, after: TEXT }, ['label', 'after']) },
      steps: {
        type: ['array', 'object'],
        description: 'Steps to follow: one list, or one for a desktop and one for a phone.',
        items: TEXT,
        properties: { desktop: TEXTS, phone: TEXTS },
        required: ['desktop', 'phone'],
        additionalProperties: false,
      },
      link: { ...NAME, description: 'An address the title opens.' },
      actions: { type: 'array', items: ACTION },
      data: { description: 'Anything the app needs to act on a press.' },
    },
    ['id', 'title'],
  ),
};
