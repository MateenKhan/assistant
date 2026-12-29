import type { Proposal } from './actions/action-types';
import type { AnswerCard } from './card-data/answer-card';
import type { FailureKind } from './browser/keys/failure-kind';
import type { RefusalCode } from './server/call-gate';
import type { ProviderErrorCode } from './server/errors/classify';

export type ChatErrorCode =
  | ProviderErrorCode
  | RefusalCode
  | FailureKind
  | 'provider_error'
  | 'no_key'
  | 'cards_only'
  | 'key_refused'
  | 'cannot_read_files'
  | 'aborted'
  | 'not_signed_in'
  | 'chat_disabled'
  | 'not_configured'
  | 'offline'
  | 'burst'
  | 'grounding_unavailable';

export type ChatSourceSent = 'whole' | 'summary';

export type ChatSource = { id: string; title: string; link?: string; kind: string; score?: number; sent?: ChatSourceSent };

export type ChatCard = ChatSource & { text: string; steps?: { desktop: string[]; phone: string[] } };

export type ChatNoticeReason = 'empty' | 'too_long' | 'repeat' | 'off_topic' | 'not_found' | 'ask_back' | 'bad_file';

export type ChatNotePage = { address: string; title: string; summary: string };

export type ChatNote = { topic: string; question: string; answer: string; pages: ChatNotePage[]; at: number; joined?: number };

export type ChatAbout = 'yes' | 'no' | 'unsure';

export type ChatHistorySent = 'none' | 'whole' | 'notes';

export type ChatUsageDetails = {
  limits?: readonly import('./provider-usage').ProviderLimit[];
  provider?: string;
  model?: string;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  firstWordMs?: number;
  totalMs?: number;
  contextTokens?: number;
  contextLimit?: number;
  maxOutputTokens?: number;
  effort?: string;
  thinking?: string;
  cached?: boolean;
  rulesVersion?: string;
  history?: { sent: ChatHistorySent; turns: number; notes: number };
};

export type ChatTurnEvent = {
  type: 'turn';
  topic: string;
  question: string;
  language: string;
  about: ChatAbout;
  name?: string;
  title?: string;
  note: ChatNote;
  notes?: ChatNote[];
};

export type ChatEvent =
  | { type: 'model'; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'failover'; from: string; to: string; reason: ProviderErrorCode }
  | ({ type: 'usage'; inputTokens: number; outputTokens: number; credits?: number } & ChatUsageDetails)
  | ChatTurnEvent
  | { type: 'summary'; text: string }
  | { type: 'error'; code: ChatErrorCode; resetsAt?: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'refused'; refusals: string[] }
  | { type: 'sources'; sources: ChatSource[] }
  | { type: 'cards'; cards: readonly AnswerCard[] }
  | { type: 'notice'; reason: ChatNoticeReason; text: string; suggestions?: string[] }
  | { type: 'done' };
