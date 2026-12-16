import type { RefusalCode } from '../../server/call-gate';
import type { FailureKind } from './failure-kind';

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type ChatErrorCode = RefusalCode | FailureKind | 'no_key' | 'aborted';

export type ChatEvent =
  | { type: 'model'; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number }
  | { type: 'error'; code: ChatErrorCode }
  | { type: 'done' };

export type SendOptions = {
  provider?: string;
  model?: string;
  system?: string;
  signal?: AbortSignal;
};

export type ChatTransport = {
  send(messages: ChatMessage[], options?: SendOptions): AsyncIterable<ChatEvent>;
};
