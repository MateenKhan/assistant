import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Proposal } from '../../actions/action-types';
import type { ChatErrorCode, ChatEvent, ChatNoticeReason, ChatSource } from '../../chat-events';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';

export type ConversationStatus = 'idle' | 'sending' | 'streaming' | 'refused' | 'failed';

export type PanelMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: readonly string[];
  mentions?: readonly string[];
  proposal?: Proposal;
  refusals?: readonly string[];
  sources?: readonly ChatSource[];
  notice?: PanelNotice;
};

export type PanelNotice = { reason: ChatNoticeReason; text: string; suggestions?: readonly string[] };

export type ParseWithoutAI = (text: string) => Proposal | null;

export type ConversationOptions = {
  parseWithoutAI?: ParseWithoutAI;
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
  const wire: ChatMessage[] = [];
  for (const message of messages) {
    if (message.notice !== undefined) {
      if (wire.at(-1)?.role === 'user') wire.pop();
      continue;
    }
    if (message.content === '' || message.proposal !== undefined) continue;
    wire.push({ role: message.role, content: message.content });
  }
  return wire;
}

function worthKeeping(message: PanelMessage | null): message is PanelMessage {
  return message !== null && (message.content !== '' || message.notice !== undefined);
}

type Setter = StoreApi<ConversationState>['setState'];
type Getter = StoreApi<ConversationState>['getState'];

function settle(set: Setter, get: Getter, patch: Partial<ConversationState>): void {
  const { streaming, messages } = get();
  const kept = worthKeeping(streaming) ? [...messages, streaming] : messages;
  set({ ...patch, messages: kept, streaming: null });
}

function appendAfterText(set: Setter, get: Getter, extra: Omit<PanelMessage, 'id' | 'role'>): void {
  const { streaming, messages } = get();
  const kept = worthKeeping(streaming) ? [...messages, streaming] : messages;
  set({
    messages: [...kept, { id: nextId(), role: 'assistant', ...extra }],
    streaming: streaming ? { id: nextId(), role: 'assistant', content: '' } : null,
  });
}

type EventHandler = (event: never, set: Setter, get: Getter) => void;

const EVENT_HANDLERS: { [K in ChatEvent['type']]?: (event: Extract<ChatEvent, { type: K }>, set: Setter, get: Getter) => void } = {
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
  proposal: (event, set, get) => appendAfterText(set, get, { content: '', proposal: event.proposal }),
  refused: (event, set, get) => appendAfterText(set, get, { content: event.refusals.join('\n'), refusals: event.refusals }),
  sources: (event, set, get) => {
    const streaming = get().streaming;
    if (streaming) set({ streaming: { ...streaming, sources: event.sources } });
  },
  notice: (event, set, get) => {
    const streaming = get().streaming;
    if (!streaming) return;
    const notice: PanelNotice = event.suggestions
      ? { reason: event.reason, text: event.text, suggestions: event.suggestions }
      : { reason: event.reason, text: event.text };
    set({ status: 'streaming', streaming: { ...streaming, content: event.text, notice } });
  },
  done: (_event, set, get) => settle(set, get, { status: 'idle' }),
};

function handle(event: ChatEvent, set: Setter, get: Getter): void {
  (EVENT_HANDLERS[event.type] as EventHandler | undefined)?.(event as never, set, get);
}

export function createConversationStore(transport: ChatTransport, options: ConversationOptions = {}): StoreApi<ConversationState> {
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
        const understood = options.parseWithoutAI?.(outgoing.text) ?? null;
        if (!understood) return run([...get().messages, message]);
        running?.abort();
        running = null;
        const proposal: Proposal = { ...understood, understoodWithoutAI: true };
        const answer: PanelMessage = { id: nextId(), role: 'assistant', content: '', proposal };
        set({ messages: [...get().messages, message, answer], streaming: null, status: 'idle', problem: null });
        return Promise.resolve();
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
