import { chatWords } from '../../chat-language/chat-language';
import type { LanguageFile } from '../../language/language-file';
import { NO_LANGUAGES } from '../../language/words-for';
import type { ChatTransport, SendOptions } from '../keys/chat-transport';
import type { ActionInput } from '../../actions/action-input';
import type { ActionRecognition } from '../../actions/action-recognition';
import type { ParseWithoutAI } from '../../chat/panel/conversation-store';
import type { ChatBackend } from './chat-backend';
import type { SavedNote } from './chat-format';
import type { PriceTable } from './chat-info';
import { NAMING_DEFAULTS, type NamingSettings } from './chat-words';
import { CHATS_DATABASE } from './idb-backend';
import type { MakePreview } from './picture-preview';

export type SummaryRequest = {
  notes: readonly SavedNote[];
  title: string;
  language: string | null;
  lastQuestion: string;
  maxWords: number;
};

export type Summarise = (request: SummaryRequest, signal?: AbortSignal) => Promise<string | null>;

export type ChatsSettings = {
  readonly backend: 'device' | 'memory' | ChatBackend;
  readonly databaseName: string;
  readonly maxChats: number;
  readonly maxBytes: number;
  readonly undoMs: number;
  readonly keepLoaded: number;
  readonly searchLimit: number;
  readonly app: string | null;
  readonly appVersion: string | null;
  readonly languages: readonly LanguageFile[];
  readonly newChatName: string;
  readonly naming: NamingSettings;
  readonly summaryWords: number;
  readonly summaryByModel: boolean;
  readonly summarise: Summarise | null;
  readonly prices: PriceTable | null;
  readonly contextLimit: number | null;
  readonly parseWithoutAI: ParseWithoutAI | null;
  readonly actionInputs?: readonly ActionInput[];
  readonly actionRecognition?: ActionRecognition;
  readonly keepPreviews: boolean;
  readonly previewMaxSide: number;
  readonly previewMaxBytes: number;
  readonly makePreview: MakePreview | null;
  readonly now: () => number;
  readonly newId: () => string;
};

export type ChatsSettingsInput = Partial<Omit<ChatsSettings, 'naming'>> & { readonly naming?: Partial<NamingSettings> };

function randomId(): string {
  const maker = globalThis.crypto as Crypto | undefined;
  if (maker?.randomUUID) return maker.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export const CHATS_DEFAULTS: Readonly<ChatsSettings> = {
  backend: 'device',
  databaseName: CHATS_DATABASE,
  maxChats: 1000,
  maxBytes: 50 * 1024 * 1024,
  undoMs: 7000,
  keepLoaded: 3,
  searchLimit: 50,
  app: null,
  appVersion: null,
  languages: NO_LANGUAGES,
  newChatName: chatWords().say('chats.new-name'),
  naming: NAMING_DEFAULTS,
  summaryWords: 50,
  summaryByModel: true,
  summarise: null,
  prices: null,
  contextLimit: null,
  parseWithoutAI: null,
  keepPreviews: false,
  previewMaxSide: 320,
  previewMaxBytes: 30_000,
  makePreview: null,
  now: Date.now,
  newId: randomId,
};

export function resolveChatsSettings(input: ChatsSettingsInput = {}): ChatsSettings {
  const newChatName = chatWords(input.languages).say('chats.new-name');
  return { ...CHATS_DEFAULTS, newChatName, ...input, naming: { ...NAMING_DEFAULTS, ...input.naming } };
}

export function summaryThrough(transport: ChatTransport): Summarise {
  return async (request, signal) => {
    const options = { summary: true, notes: request.notes, ...(signal ? { signal } : {}) } as SendOptions;
    let summary: string | null = null;
    for await (const event of transport.send([{ role: 'user', content: request.lastQuestion }], options)) {
      const fields = event as { type: string; text?: unknown };
      if (fields.type === 'error') return null;
      if (fields.type === 'summary' && typeof fields.text === 'string') summary = fields.text;
    }
    return summary;
  };
}
