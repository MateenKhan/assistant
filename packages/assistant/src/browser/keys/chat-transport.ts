import type { ChatEvent, ChatNote, ChatNotePage } from '../../chat-events';

export type { ChatErrorCode, ChatEvent } from '../../chat-events';

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  pages?: ChatNotePage[];
};

export type SendOptions = {
  provider?: string;
  model?: string;
  system?: string;
  signal?: AbortSignal;
  notes?: ChatNote[];
  lastAnswerAt?: number;
  summary?: true;
  language?: string;
};

export type ChatTransport = {
  send(messages: ChatMessage[], options?: SendOptions): AsyncIterable<ChatEvent>;
};
