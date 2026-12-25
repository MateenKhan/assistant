import type { PanelMessage } from '../../chat/panel/conversation-store';
import { CHAT_FORMAT, CHAT_FORMAT_VERSION, type ChatFile, type SavedChat } from './chat-format';
import { savedFromPanel } from './chat-record';
import { CHAT_FILE_SCHEMA } from './chat-schema';
import { nameFrom, NAMING_DEFAULTS, titleFrom, type NamingSettings } from './chat-words';
import { schemaProblems } from './schema-read';

export type LiftContext = {
  now: number;
  newId: () => string;
  libraryVersion: string;
  app?: string | null;
  appVersion?: string | null;
  naming?: NamingSettings;
};

export type ReadResult = { chats: SavedChat[]; problems: string[] };

type Lift = (value: unknown, context: LiftContext) => unknown;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function plainMessages(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && value.format === undefined && Array.isArray(value.messages)) return value.messages;
  return null;
}

function versionOf(value: unknown): number | null {
  if (plainMessages(value)) return 0;
  if (isRecord(value) && value.format === CHAT_FORMAT && Number.isInteger(value.version)) return value.version as number;
  return null;
}

function panelMessage(item: unknown, context: LiftContext): PanelMessage | null {
  if (!isRecord(item) || typeof item.content !== 'string') return null;
  if (item.role !== 'user' && item.role !== 'assistant') return null;
  return { ...(item as Partial<PanelMessage>), id: typeof item.id === 'string' ? item.id : context.newId(), role: item.role, content: item.content };
}

function fromPlainList(value: unknown, context: LiftContext): unknown {
  const naming = context.naming ?? NAMING_DEFAULTS;
  const panel = (plainMessages(value) ?? []).map((item) => panelMessage(item, context)).filter((item): item is PanelMessage => item !== null);
  const messages = panel.map((message) => savedFromPanel(message, context.now));
  const first = messages.find((message) => message.who === 'person')?.text ?? '';
  const times = messages.map((message) => message.at);
  const chat: SavedChat = {
    id: context.newId(),
    name: nameFrom(first, naming),
    nameByHand: false,
    title: titleFrom(first, naming),
    summary: null,
    topics: [],
    language: null,
    pinned: false,
    createdAt: times.length > 0 ? Math.min(...times) : context.now,
    lastUsedAt: times.length > 0 ? Math.max(...times) : context.now,
    app: context.app ?? null,
    appVersion: context.appVersion ?? null,
    libraryVersion: context.libraryVersion,
    notes: [],
    messages,
  };
  return { format: CHAT_FORMAT, version: 1, exportedAt: context.now, chats: [chat] };
}

const LIFTS: Readonly<Record<number, Lift>> = {
  0: fromPlainList,
  1: (value) => ({ ...(value as Record<string, unknown>), version: 2 }),
};

export function readChatFile(value: unknown, context: LiftContext): ReadResult {
  let version = versionOf(value);
  if (version === null) return { chats: [], problems: ['This is not a file of saved chats.'] };
  if (version > CHAT_FORMAT_VERSION) return { chats: [], problems: [`This file was made by a newer version (format ${version}).`] };
  let lifted = value;
  while (version < CHAT_FORMAT_VERSION) {
    const lift = LIFTS[version];
    if (!lift) return { chats: [], problems: [`Format ${version} can no longer be read.`] };
    lifted = lift(lifted, context);
    version += 1;
  }
  const problems = schemaProblems(CHAT_FILE_SCHEMA, lifted);
  return problems.length > 0 ? { chats: [], problems } : { chats: (lifted as ChatFile).chats, problems: [] };
}
