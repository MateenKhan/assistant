import type { ChatEvent, ChatNote, ChatNotePage } from '../../chat-events';

export type { ChatErrorCode, ChatEvent } from '../../chat-events';

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  pages?: ChatNotePage[] | string[];
  files?: ChatWireFile[];
  changes?: ChatWireChange[];
};

export type ChatWireFile = { name: string; type?: string; mediaType?: string; size?: number; data: string; blob?: Blob };

export type ChatWireChange = { action: string; args: Record<string, unknown> };

export type TransportReads = { blobs?: boolean; changes?: boolean };

export type SendOptions = {
  selection?: import('../../actions/selection').ChatSelection;
  provider?: string;
  model?: string;
  system?: string;
  signal?: AbortSignal;
  notes?: ChatNote[];
  lastAnswerAt?: number;
  summary?: true;
  language?: string;
  files?: ChatWireFile[];
  pinned?: string[];
};

export type ChatTransport = {
  readonly reads?: TransportReads;
  send(messages: ChatMessage[], options?: SendOptions): AsyncIterable<ChatEvent>;
};
