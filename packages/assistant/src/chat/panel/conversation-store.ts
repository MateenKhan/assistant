import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ChatErrorCode, ChatEvent } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';

export type ConversationStatus = 'idle' | 'sending' | 'streaming' | 'refused' | 'failed';

export type PanelMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: readonly string[];
  mentions?: readonly string[];
};

export type ConversationProblem = { code: ChatErrorCode; resetsAt?: string };

export type OutgoingMessage = {
  text: string;
  attachments?: readonly string[];
  mentions?: readonly string[];
};

export type ConversationState = {
  messages: readonly PanelMessage[];
  streaming: PanelMessage | null;
  status: ConversationStatus;
  problem: ConversationProblem | null;
  model: { provider: string; model: string } | null;
  send: (message: OutgoingMessage) => Promise<void>;
  stop: () => void;
  retryLast: () => Promise<void>;
  clear: () => void;
};

const REFUSED_CODES: ReadonlySet<ChatErrorCode> = new Set<ChatErrorCode>([
  'not_signed_in',
  'chat_disabled',
  'not_configured',
  'no_key',
  'daily_limit',
  'monthly_cap',
  'no_credits',
]);

export function statusFor(code: ChatErrorCode): ConversationStatus {
  return REFUSED_CODES.has(code) ? 'refused' : 'failed';
}

let counter = 0;

function nextId(): string {
  counter += 1;
  return `m${Date.now().toString(36)}-${counter}`;
}

function toWire(messages: readonly PanelMessage[]): ChatMessage[] {
  return messages.map((message) => ({ role: message.role, content: message.content }));
}

type Setter = StoreApi<ConversationState>['setState'];
type Getter = StoreApi<ConversationState>['getState'];

function settle(set: Setter, get: Getter, patch: Partial<ConversationState>): void {
  const { streaming, messages } = get();
  const kept = streaming && streaming.content !== '' ? [...messages, streaming] : messages;
  set({ ...patch, messages: kept, streaming: null });
}

type EventHandler = (event: never, set: Setter, get: Getter) => void;

const EVENT_HANDLERS: { [K in ChatEvent['type']]: (event: Extract<ChatEvent, { type: K }>, set: Setter, get: Getter) => void } = {
  model: (event, set) => set({ model: { provider: event.provider, model: event.model } }),
  text: (event, set, get) => {
    const streaming = get().streaming;
    if (!streaming) return;
    set({ status: 'streaming', streaming: { ...streaming, content: streaming.content + event.delta } });
  },
  failover: () => undefined,
  usage: () => undefined,
  error: (event, set, get) => {
    if (event.code === 'aborted') return settle(set, get, { status: 'idle' });
    const problem = event.resetsAt === undefined ? { code: event.code } : { code: event.code, resetsAt: event.resetsAt };
    settle(set, get, { status: statusFor(event.code), problem });
  },
  done: (_event, set, get) => settle(set, get, { status: 'idle' }),
};

function handle(event: ChatEvent, set: Setter, get: Getter): void {
  (EVENT_HANDLERS[event.type] as EventHandler)(event as never, set, get);
}

export function createConversationStore(transport: ChatTransport): StoreApi<ConversationState> {
  let running: AbortController | null = null;

  return createStore<ConversationState>()((set, get) => {
    async function run(history: readonly PanelMessage[]): Promise<void> {
      running?.abort();
      const controller = new AbortController();
      running = controller;
      set({ messages: history, status: 'sending', problem: null, streaming: { id: nextId(), role: 'assistant', content: '' } });
      try {
        for await (const event of transport.send(toWire(history), { signal: controller.signal })) {
          if (running !== controller) return;
          handle(event, set, get);
          if (event.type === 'done' || event.type === 'error') break;
        }
        if (running === controller && get().streaming) settle(set, get, { status: 'idle' });
      } catch {
        if (running === controller) settle(set, get, { status: 'failed', problem: { code: 'network' } });
      } finally {
        if (running === controller) running = null;
      }
    }

    return {
      messages: [],
      streaming: null,
      status: 'idle',
      problem: null,
      model: null,
      send: (outgoing) => {
        const message: PanelMessage = {
          id: nextId(),
          role: 'user',
          content: outgoing.text,
          ...(outgoing.attachments?.length ? { attachments: outgoing.attachments } : {}),
          ...(outgoing.mentions?.length ? { mentions: outgoing.mentions } : {}),
        };
        return run([...get().messages, message]);
      },
      stop: () => {
        const controller = running;
        running = null;
        controller?.abort();
        settle(set, get, { status: 'idle' });
      },
      retryLast: () => {
        const messages = get().messages;
        const lastUser = messages.map((message) => message.role).lastIndexOf('user');
        if (lastUser < 0) return Promise.resolve();
        return run(messages.slice(0, lastUser + 1));
      },
      clear: () => {
        running?.abort();
        running = null;
        set({ messages: [], streaming: null, status: 'idle', problem: null });
      },
    };
  });
}
