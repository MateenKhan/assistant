import type { ChatEvent } from '../../chat-events';

export type { ChatErrorCode, ChatEvent } from '../../chat-events';

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type SendOptions = {
  provider?: string;
  model?: string;
  system?: string;
  signal?: AbortSignal;
};

export type ChatTransport = {
  send(messages: ChatMessage[], options?: SendOptions): AsyncIterable<ChatEvent>;
};
