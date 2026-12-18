import type { Proposal } from './actions/action-types';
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
  | 'aborted'
  | 'not_signed_in'
  | 'chat_disabled'
  | 'not_configured'
  | 'offline'
  | 'burst'
  | 'grounding_unavailable';

export type ChatSource = { id: string; title: string; link?: string; kind: string };

export type ChatCard = ChatSource & { text: string; steps?: { desktop: string[]; phone: string[] } };

export type ChatNoticeReason = 'empty' | 'too_long' | 'repeat' | 'off_topic' | 'not_found';

export type ChatEvent =
  | { type: 'model'; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'failover'; from: string; to: string; reason: ProviderErrorCode }
  | { type: 'usage'; inputTokens: number; outputTokens: number; credits?: number }
  | { type: 'error'; code: ChatErrorCode; resetsAt?: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'refused'; refusals: string[] }
  | { type: 'sources'; sources: ChatSource[] }
  | { type: 'notice'; reason: ChatNoticeReason; text: string; suggestions?: string[] }
  | { type: 'done' };
