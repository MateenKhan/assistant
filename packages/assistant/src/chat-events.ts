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
  | 'aborted'
  | 'not_signed_in'
  | 'chat_disabled'
  | 'not_configured'
  | 'offline';

export type ChatEvent =
  | { type: 'model'; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'failover'; from: string; to: string; reason: ProviderErrorCode }
  | { type: 'usage'; inputTokens: number; outputTokens: number; credits?: number }
  | { type: 'error'; code: ChatErrorCode; resetsAt?: string }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'refused'; refusals: string[] }
  | { type: 'done' };
