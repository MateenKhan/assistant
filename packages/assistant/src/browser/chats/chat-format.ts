import type { AnswerCard } from '../../card-data/answer-card';

export const CHAT_FORMAT = 'assistant-chats' as const;

export const CHAT_FORMAT_VERSION = 2 as const;

export type SavedAttachment = { name: string; size: number | null; preview?: string };

export type SavedSourceSent = 'whole' | 'summary';

export type SavedSource = {
  id: string | null;
  kind: string | null;
  address: string | null;
  title: string;
  score: number | null;
  sent: SavedSourceSent | null;
};

export type SavedPage = { address: string; title: string; summary: string };

export type SavedNote = {
  topic: string;
  question: string;
  answer: string;
  pages: SavedPage[];
  at: number;
  joined?: number;
};

export type SavedAbout = 'yes' | 'no' | 'unsure';

export type SavedAnswerSettings = {
  effort: string | null;
  thinking: string | null;
  limits: Record<string, number>;
};

export type SavedTokens = {
  in: number | null;
  cacheRead: number | null;
  cacheWrite: number | null;
  out: number | null;
  context: number | null;
  contextLimit: number | null;
};

export type SavedSeconds = {
  firstWord: number | null;
  total: number | null;
  firstWordAtServer: number | null;
  totalAtServer: number | null;
};

export type SavedHistory = { sent: 'none' | 'whole' | 'notes'; turns: number; notes: number };

export type SavedNotice = { reason: string; suggestions: string[] };

export type SavedFailover = { from: string; to: string; reason: string };

export type SavedAnswer = {
  provider: string | null;
  model: string | null;
  rulesVersion: string | null;
  settings: SavedAnswerSettings;
  history: SavedHistory | null;
  tokens: SavedTokens;
  credits: number | null;
  seconds: SavedSeconds;
  sources: SavedSource[];
  cards?: AnswerCard[];
  question: string | null;
  topic: string | null;
  language: string | null;
  about: SavedAbout | null;
  note: SavedNote | null;
  notice: SavedNotice | null;
  error: string | null;
  helpful: boolean | null;
  helpfulNote: string | null;
  fromSavedAnswer: boolean | null;
  withoutModel: boolean;
  failovers: SavedFailover[];
  refusals: string[];
  proposal: unknown;
};

export type SavedWho = 'person' | 'assistant';

export type SavedReplaced = 'edit' | 'retry';

export type SavedMessage = {
  id: string;
  who: SavedWho;
  text: string;
  at: number;
  attachments: SavedAttachment[];
  mentions: string[];
  pages: string[];
  editedFrom: string | null;
  stopped: boolean;
  replaced: SavedReplaced | null;
  answer: SavedAnswer | null;
};

export type SavedSummary = { text: string; at: number; by: 'model' | 'notes' };

export type SavedChat = {
  id: string;
  name: string;
  nameByHand: boolean;
  title: string;
  summary: SavedSummary | null;
  topics: string[];
  language: string | null;
  pinned: boolean;
  createdAt: number;
  lastUsedAt: number;
  app: string | null;
  appVersion: string | null;
  libraryVersion: string;
  notes: SavedNote[];
  messages: SavedMessage[];
};

export type ChatFile = {
  format: typeof CHAT_FORMAT;
  version: typeof CHAT_FORMAT_VERSION;
  exportedAt: number;
  chats: SavedChat[];
};

export type ChatHead = Omit<SavedChat, 'notes' | 'messages'> & {
  messageCount: number;
  questionCount: number;
  bytes: number;
  deletedAt: number | null;
};

export function emptyAnswer(): SavedAnswer {
  return {
    provider: null,
    model: null,
    rulesVersion: null,
    settings: { effort: null, thinking: null, limits: {} },
    history: null,
    tokens: { in: null, cacheRead: null, cacheWrite: null, out: null, context: null, contextLimit: null },
    credits: null,
    seconds: { firstWord: null, total: null, firstWordAtServer: null, totalAtServer: null },
    sources: [],
    question: null,
    topic: null,
    language: null,
    about: null,
    note: null,
    notice: null,
    error: null,
    helpful: null,
    helpfulNote: null,
    fromSavedAnswer: null,
    withoutModel: false,
    failovers: [],
    refusals: [],
    proposal: null,
  };
}

export function chatOf(head: ChatHead, notes: readonly SavedNote[], messages: readonly SavedMessage[]): SavedChat {
  const { messageCount: _messages, questionCount: _questions, bytes: _bytes, deletedAt: _deleted, ...kept } = head;
  return { ...kept, notes: [...notes], messages: [...messages] };
}

export function headOf(chat: SavedChat, bytes: number): ChatHead {
  const { notes: _notes, messages, ...kept } = chat;
  return {
    ...kept,
    messageCount: messages.length,
    questionCount: messages.filter((message) => message.who === 'person').length,
    bytes,
    deletedAt: null,
  };
}
