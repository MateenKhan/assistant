import { CHAT_FORMAT, CHAT_FORMAT_VERSION } from './chat-format';
import { PREVIEW_MAX_CHARS, PREVIEW_PATTERN } from './preview-rule';

export type SchemaNode = {
  readonly $ref?: string;
  readonly type?: string | readonly string[];
  readonly description?: string;
  readonly const?: unknown;
  readonly enum?: readonly unknown[];
  readonly minimum?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
  readonly properties?: Readonly<Record<string, SchemaNode>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean | SchemaNode;
  readonly items?: SchemaNode;
};

const TEXT: SchemaNode = { type: 'string' };
const TEXT_OR_NONE: SchemaNode = { type: ['string', 'null'] };
const COUNT_OR_NONE: SchemaNode = { type: ['integer', 'null'], minimum: 0 };
const TIME: SchemaNode = { type: 'integer', minimum: 0, description: 'Milliseconds since 1970-01-01 UTC.' };
const YES_NO: SchemaNode = { type: 'boolean' };
const TEXT_LIST: SchemaNode = { type: 'array', items: TEXT };

function record(description: string, properties: Record<string, SchemaNode>, optional: readonly string[] = []): SchemaNode {
  return {
    type: 'object',
    description,
    properties,
    required: Object.keys(properties).filter((key) => !optional.includes(key)),
    additionalProperties: false,
  };
}

function listOf(name: string): SchemaNode {
  return { type: 'array', items: { $ref: `#/$defs/${name}` } };
}

function orNone(name: string): SchemaNode {
  return { $ref: `#/$defs/${name}OrNone` };
}

const DEFS: Record<string, SchemaNode> = {
  attachment: record(
    'A file the person attached: its name and size, never its content. A picture may carry a small preview.',
    {
      name: TEXT,
      size: { type: ['integer', 'null'], minimum: 0, description: 'Bytes; null when the size was not known.' },
      preview: {
        type: 'string',
        pattern: PREVIEW_PATTERN,
        maxLength: PREVIEW_MAX_CHARS,
        description: 'A small picture of a picture, as a data address, redrawn so it holds no camera data. Kept only when the app switched previews on. Never sent to a model.',
      },
    },
    ['preview'],
  ),
  source: record('A source shown under an answer.', {
    id: { type: ['string', 'null'], description: 'The id the app gave the source.' },
    kind: { type: ['string', 'null'], description: 'The kind of page, as the app names it.' },
    address: { type: ['string', 'null'], description: 'The link of the page; null when the source has none.' },
    title: TEXT,
    score: { type: ['number', 'null'], description: 'The search score of the page for this question.' },
    sent: { enum: ['whole', 'summary', null], description: 'Whether the page text went to the model whole or as its summary.' },
  }),
  history: record('How the earlier turns of the chat were sent to the model.', {
    sent: { enum: ['none', 'whole', 'notes'], description: 'none: no earlier turn; whole: word for word; notes: old turns as notes.' },
    turns: { type: 'integer', minimum: 0, description: 'Earlier turns sent word for word.' },
    notes: { type: 'integer', minimum: 0, description: 'Notes sent in place of older turns.' },
  }),
  page: record('A page named in a note.', { address: TEXT, title: TEXT, summary: TEXT }),
  note: record(
    'What one answered question was about, in short English. Notes stand in for old turns when a chat is sent to a model.',
    {
      topic: TEXT,
      question: TEXT,
      answer: TEXT,
      pages: listOf('page'),
      at: TIME,
      joined: { type: 'integer', minimum: 1, description: 'How many older notes were joined into this one.' },
    },
    ['joined'],
  ),
  answerSettings: record('The model settings that change an answer.', {
    effort: TEXT_OR_NONE,
    thinking: TEXT_OR_NONE,
    limits: { type: 'object', description: 'Named limits, such as maxOutputTokens.', additionalProperties: { type: 'number' } },
  }),
  tokens: record('Tokens of one answer. cacheRead and cacheWrite are parts of in.', {
    in: COUNT_OR_NONE,
    cacheRead: COUNT_OR_NONE,
    cacheWrite: COUNT_OR_NONE,
    out: COUNT_OR_NONE,
    context: { type: ['integer', 'null'], minimum: 0, description: 'Size of the history part sent with the question.' },
    contextLimit: { type: ['integer', 'null'], minimum: 0, description: 'Size at which old turns go over to notes.' },
  }),
  seconds: record('How long the answer took.', {
    firstWord: { type: ['number', 'null'], minimum: 0, description: 'From sending to the first word, as the person saw it.' },
    total: { type: ['number', 'null'], minimum: 0, description: 'From sending to the end of the answer.' },
    firstWordAtServer: { type: ['number', 'null'], minimum: 0, description: 'From the request arriving to the first word.' },
    totalAtServer: { type: ['number', 'null'], minimum: 0, description: 'From the request arriving to the end of the answer.' },
  }),
  notice: record('A fixed text given in place of a model answer.', {
    reason: { type: 'string', description: 'Why: empty, too_long, repeat, off_topic, not_found.' },
    suggestions: TEXT_LIST,
  }),
  failover: record('A move from one provider to the next.', { from: TEXT, to: TEXT, reason: TEXT }),
  answer: record('Everything known about how an answer was made.', {
    provider: TEXT_OR_NONE,
    model: TEXT_OR_NONE,
    rulesVersion: { type: ['string', 'null'], description: 'A short fingerprint of the fixed instructions the model got; it changes when they change.' },
    settings: { $ref: '#/$defs/answerSettings' },
    history: orNone('history'),
    tokens: { $ref: '#/$defs/tokens' },
    credits: { type: ['number', 'null'], minimum: 0 },
    seconds: { $ref: '#/$defs/seconds' },
    sources: listOf('source'),
    cards: { type: 'array', items: { type: 'object' }, description: 'The cards shown under the answer, as answer-card-1.json defines them.' },
    question: { type: ['string', 'null'], description: 'The search question in English.' },
    topic: TEXT_OR_NONE,
    language: { type: ['string', 'null'], description: 'The language the question was written in.' },
    about: { enum: ['yes', 'no', 'unsure', null], description: 'Whether the question was about what the app covers.' },
    note: orNone('note'),
    notice: orNone('notice'),
    error: { type: ['string', 'null'], description: 'The error code when the answer failed.' },
    helpful: { type: ['boolean', 'null'], description: 'What the person marked; null when not marked.' },
    helpfulNote: { type: ['string', 'null'], description: 'What the person wrote when marking the answer not helpful.' },
    fromSavedAnswer: { type: ['boolean', 'null'], description: 'True when a saved answer was given without a new model call.' },
    withoutModel: { type: 'boolean', description: 'True when the app understood the question without any model.' },
    failovers: listOf('failover'),
    refusals: TEXT_LIST,
    proposal: { description: 'The changes the assistant proposed, as the app defines them; null when none.' },
  }, ['cards']),
  message: record('One message of a chat.', {
    id: TEXT,
    who: { enum: ['person', 'assistant'] },
    text: TEXT,
    at: TIME,
    attachments: listOf('attachment'),
    mentions: TEXT_LIST,
    pages: { type: 'array', items: TEXT, description: 'The ids of the pages the person pointed at.' },
    editedFrom: { type: ['string', 'null'], description: 'The id of the message this one is an edited copy of.' },
    stopped: { type: 'boolean', description: 'True when the person stopped the answer.' },
    replaced: { enum: ['edit', 'retry', null], description: 'Set on a message that an edit or a retry took out of the chat.' },
    answer: orNone('answer'),
  }),
  summary: record('A summary of the chat.', { text: TEXT, at: TIME, by: { enum: ['model', 'notes'] } }),
  chat: record('One chat.', {
    id: TEXT,
    name: { type: 'string', description: 'One to three words.' },
    nameByHand: { type: 'boolean', description: 'True when the person typed the name; such a name is never changed.' },
    title: TEXT,
    summary: orNone('summary'),
    topics: TEXT_LIST,
    language: TEXT_OR_NONE,
    pinned: YES_NO,
    createdAt: TIME,
    lastUsedAt: TIME,
    app: TEXT_OR_NONE,
    appVersion: TEXT_OR_NONE,
    libraryVersion: TEXT,
    notes: listOf('note'),
    messages: listOf('message'),
  }),
};

function withNone(defs: Record<string, SchemaNode>, names: readonly string[]): Record<string, SchemaNode> {
  const next = { ...defs };
  for (const name of names) next[`${name}OrNone`] = { ...defs[name]!, type: ['object', 'null'] };
  return next;
}

export const CHAT_FILE_SCHEMA: SchemaNode & { readonly $schema: string; readonly $id: string; readonly title: string; readonly $defs: Readonly<Record<string, SchemaNode>> } = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://assistant.jugaaadi.com/schema/${CHAT_FORMAT}-${CHAT_FORMAT_VERSION}.json`,
  title: 'Saved chats',
  type: 'object',
  description:
    'Chats saved or exported by @jugaaadi/assistant. Holds what the person typed and what the assistant gave; never a key, an account, an address or a device number.',
  properties: {
    format: { const: CHAT_FORMAT },
    version: { const: CHAT_FORMAT_VERSION },
    exportedAt: TIME,
    chats: listOf('chat'),
  },
  required: ['format', 'version', 'exportedAt', 'chats'],
  additionalProperties: false,
  $defs: withNone(DEFS, ['note', 'notice', 'answer', 'summary', 'history']),
};
