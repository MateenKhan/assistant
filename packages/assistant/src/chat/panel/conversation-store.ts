import { createStore, type StoreApi } from 'zustand/vanilla';
import { bindSelection, readSelection, type ChatSelection } from '../../actions/selection';
import type { ApprovalTicket } from '../../actions/action-approvals';
import type { Proposal } from '../../actions/action-types';
import type { ActionInput } from '../../actions/action-input';
import { localRecognizer, type ActionRecognition } from '../../actions/action-recognition';
import type { AnswerCard } from '../../card-data/answer-card';
import type { ChatErrorCode, ChatEvent, ChatNoticeReason, ChatSource } from '../../chat-events';
import type { ChatMessage, ChatTransport, ChatWireChange, ChatWireFile, TransportReads } from '../../browser/keys/chat-transport';

export type ConversationStatus = 'idle' | 'sending' | 'streaming' | 'refused' | 'failed';

export type SentFile = { name: string; size: number; type?: string; file?: Blob; showOnly?: boolean; previewUrl?: string; preview?: string };

export type AnswerPage = { address: string; title: string; summary: string };

export type PanelMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: readonly string[];
  mentions?: readonly string[];
  proposal?: Proposal;
  refusals?: readonly string[];
  sources?: readonly ChatSource[];
  cards?: readonly AnswerCard[];
  notice?: PanelNotice;
  at?: number;
  files?: readonly SentFile[];
  editedFrom?: string;
  stopped?: boolean;
  helpful?: boolean;
  helpfulNote?: string;
  pages?: readonly string[];
  notePages?: readonly AnswerPage[];
};

export type PanelNotice = { reason: ChatNoticeReason; text: string; suggestions?: readonly string[] };

export type ParseWithoutAI = (text: string, selection?: ChatSelection) => Proposal | null;

export type AskReason = 'send' | 'retry' | 'edit';

export type ConversationStep =
  | { kind: 'asked'; question: PanelMessage; reason: AskReason; at: number }
  | { kind: 'event'; questionId: string; event: ChatEvent; at: number }
  | { kind: 'settled'; questionId: string; stopped: boolean; withoutModel: boolean; at: number };

export type ConversationOptions = {
  parseWithoutAI?: ParseWithoutAI;
  actionInputs?: readonly ActionInput[];
  actionRecognition?: ActionRecognition;
  initialMessages?: readonly PanelMessage[];
  observe?: (step: ConversationStep) => void;
  sendExtras?: () => Record<string, unknown>;
  now?: () => number;
};

export type ConversationProblem = { code: ChatErrorCode; resetsAt?: string };

export type OutgoingMessage = {
  approval?: ApprovalTicket;
  retryFeedbackFor?: string;
  selection?: ChatSelection;
  text: string;
  attachments?: readonly string[];
  mentions?: readonly string[];
  files?: readonly SentFile[];
  pages?: readonly string[];
};

export type ConversationState = {
  messages: readonly PanelMessage[];
  streaming: PanelMessage | null;
  status: ConversationStatus;
  problem: ConversationProblem | null;
  model: { provider: string; model: string } | null;
  usage?: Extract<ChatEvent, { type: 'usage' }> | null;
  send: (message: OutgoingMessage) => Promise<void>;
  stop: () => void;
  retryLast: () => Promise<void>;
  clear: () => void;
  editQuestion: (messageId: string, text: string) => Promise<void>;
  answerAgain: (messageId: string) => Promise<void>;
  rate: (messageId: string, helpful: boolean | null, note?: string) => void;
  restore: (messages: readonly PanelMessage[]) => boolean;
  attachPreviews: (messageId: string, previews: readonly (string | null)[]) => void;
};

const REFUSED_CODES: ReadonlySet<ChatErrorCode> = new Set<ChatErrorCode>([
  'not_signed_in',
  'chat_disabled',
  'not_configured',
  'no_key',
  'cannot_read_files',
  'daily_limit',
  'monthly_cap',
  'no_credits',
]);

export function statusFor(code: ChatErrorCode): ConversationStatus {
  return REFUSED_CODES.has(code) ? 'refused' : 'failed';
}

const LOAD_TAG = Math.random().toString(36).slice(2, 6);

let counter = 0;

function nextId(): string {
  counter += 1;
  return `m${Date.now().toString(36)}${LOAD_TAG}-${counter}`;
}

type QuestionExtras = { files?: readonly ChatWireFile[]; pages?: readonly string[] };

const BASE64_STEP = 0x8000;

async function wireFile(file: SentFile): Promise<ChatWireFile | null> {
  if (!file.file) return null;
  try {
    const bytes = new Uint8Array(await file.file.arrayBuffer());
    let binary = '';
    for (let at = 0; at < bytes.length; at += BASE64_STEP) binary += String.fromCharCode(...bytes.subarray(at, at + BASE64_STEP));
    return { name: file.name, type: file.type ?? file.file.type, size: file.size, data: btoa(binary) };
  } catch {
    return null;
  }
}

function filesToSend(message: PanelMessage): readonly SentFile[] {
  return (message.files ?? []).filter((file) => file.file !== undefined && !file.showOnly);
}

function onlyShows(question: PanelMessage): boolean {
  return question.content.trim() === '' && question.files !== undefined && question.files.length > 0 && question.files.every((file) => file.showOnly);
}

function blobFiles(message: PanelMessage): ChatWireFile[] {
  return filesToSend(message).flatMap(({ name, type, size, file }) => (file ? [{ name, type: type ?? file.type, size, data: '', blob: file }] : []));
}

async function withFiles(question: PanelMessage, reads: TransportReads | undefined): Promise<QuestionExtras> {
  const read = reads?.blobs ? blobFiles(question) : await Promise.all(filesToSend(question).map(wireFile));
  const files = read.filter((file): file is ChatWireFile => file !== null);
  return { ...(files.length > 0 ? { files } : {}), ...(question.pages?.length ? { pages: question.pages } : {}) };
}

function changesTurn(proposal: Proposal): ChatMessage | null {
  const changes = proposal.changes.map<ChatWireChange>(({ action, args }) => ({ action, args }));
  const content = proposal.openQuestions.join('\n');
  return content === '' && changes.length === 0 ? null : { role: 'assistant', content, changes };
}

function wordsOf(message: PanelMessage, takesFiles: boolean, answered: boolean): string | null {
  if (message.content.trim() !== '' || (takesFiles && message.role === 'user')) return message.content;
  return message.role === 'user' && answered ? (message.attachments?.join(', ') ?? null) : null;
}

function toWire(messages: readonly PanelMessage[], extras: QuestionExtras = {}, reads: TransportReads = {}): ChatMessage[] {
  const question = messages[messages.length - 1];
  const wire: ChatMessage[] = [];
  for (const [at, message] of messages.entries()) {
    if (message.notice !== undefined) {
      if (wire.at(-1)?.role === 'user') wire.pop();
      continue;
    }
    if (message.proposal !== undefined) {
      const turn = reads.changes ? changesTurn(message.proposal) : null;
      if (turn) wire.push(turn);
      continue;
    }
    const earlier = reads.blobs && message !== question ? blobFiles(message) : [];
    const takesFiles = earlier.length > 0 || (message === question && extras.files !== undefined);
    const content = wordsOf(message, takesFiles, message === question || messages[at + 1]?.role === 'assistant');
    if (content === null) continue;
    const turn: ChatMessage = { role: message.role, content, ...(earlier.length > 0 ? { files: earlier } : {}) };
    if (message === question && message.role === 'user') wire.push({ ...turn, ...extras } as ChatMessage);
    else wire.push(message.notePages?.length ? ({ ...turn, pages: message.notePages } as ChatMessage) : turn);
  }
  return wire;
}

function worthKeeping(message: PanelMessage | null): message is PanelMessage {
  return message !== null && (message.content !== '' || message.notice !== undefined || message.cards !== undefined);
}

type Setter = StoreApi<ConversationState>['setState'];
type Getter = StoreApi<ConversationState>['getState'];

function settle(set: Setter, get: Getter, patch: Partial<ConversationState>): void {
  const { streaming, messages } = get();
  const kept = worthKeeping(streaming) ? [...messages, streaming] : messages;
  set({ ...patch, messages: kept, streaming: null });
}

function appendAfterText(set: Setter, get: Getter, extra: Omit<PanelMessage, 'id' | 'role'>, at: number): void {
  const { streaming, messages } = get();
  const kept = worthKeeping(streaming) ? [...messages, streaming] : messages;
  set({
    messages: [...kept, { id: nextId(), role: 'assistant', at, ...extra }],
    streaming: streaming ? { id: nextId(), role: 'assistant', content: '', at } : null,
  });
}

type EventHandler = (event: never, set: Setter, get: Getter, at: number) => void;

const EVENT_HANDLERS: {
  [K in ChatEvent['type']]: (event: Extract<ChatEvent, { type: K }>, set: Setter, get: Getter, at: number) => void;
} = {
  model: (event, set, get) => {
    const last = get().model;
    set({ model: { provider: event.provider, model: event.model },
      ...(last?.provider === event.provider && last.model === event.model ? {} : { usage: null }) });
  },
  text: (event, set, get) => {
    const streaming = get().streaming;
    if (!streaming) return;
    set({ status: 'streaming', streaming: { ...streaming, content: streaming.content + event.delta } });
  },
  failover: () => undefined,
  usage: (event, set, get) => {
    const last = get().model;
    const model = event.provider && event.model ? { provider: event.provider, model: event.model } : last;
    set({ usage: event, model });
  },
  error: (event, set, get) => {
    if (event.code === 'aborted') return settle(set, get, { status: 'idle' });
    const problem = event.resetsAt === undefined ? { code: event.code } : { code: event.code, resetsAt: event.resetsAt };
    settle(set, get, { status: statusFor(event.code), problem });
  },
  proposal: (event, set, get, at) => appendAfterText(set, get, { content: '', proposal: event.proposal }, at),
  refused: (event, set, get, at) => appendAfterText(set, get, { content: event.refusals.join('\n'), refusals: event.refusals }, at),
  sources: (event, set, get) => {
    const streaming = get().streaming;
    if (streaming) set({ streaming: { ...streaming, sources: event.sources } });
  },
  cards: (event, set, get) => {
    const streaming = get().streaming;
    if (streaming && Array.isArray(event.cards) && event.cards.length > 0) set({ streaming: { ...streaming, cards: event.cards } });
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
  summary: () => undefined,
  turn: (event, set, get) => {
    const streaming = get().streaming;
    const pages = pagesOf(event);
    if (streaming && pages.length > 0) set({ streaming: { ...streaming, notePages: pages } });
  },
};

function pagesOf(event: unknown): readonly AnswerPage[] {
  const note = (event as { note?: { pages?: unknown } }).note;
  if (!Array.isArray(note?.pages)) return [];
  return note.pages.filter(
    (page): page is AnswerPage =>
      typeof page?.address === 'string' && typeof page?.title === 'string' && typeof page?.summary === 'string',
  );
}

function handle(event: ChatEvent, set: Setter, get: Getter, at: number): void {
  (EVENT_HANDLERS as Partial<Record<string, EventHandler>>)[event.type]?.(event as never, set, get, at);
}

function questionBefore(messages: readonly PanelMessage[], index: number): number {
  for (let at = index; at >= 0; at -= 1) if (messages[at]!.role === 'user') return at;
  return -1;
}

type Running = { controller: AbortController; questionId: string };

export function createConversationStore(transport: ChatTransport, options: ConversationOptions = {}): StoreApi<ConversationState> {
  let running: Running | null = null;
  const now = options.now ?? Date.now;
  const recognise = options.parseWithoutAI && localRecognizer(options.parseWithoutAI, options.actionInputs ?? [], options.actionRecognition);
  // keep: Only live turns can retry with the original reference. Do not inject it into later turns.
  const selections = new WeakMap<PanelMessage, ChatSelection>();

  function settled(questionId: string, stopped: boolean, withoutModel = false): void {
    options.observe?.({ kind: 'settled', questionId, stopped, withoutModel, at: now() });
  }

  return createStore<ConversationState>()((set, get) => {
    function halt(): void {
      const active = running;
      running = null;
      active?.controller.abort();
      if (active) settled(active.questionId, true);
    }

    async function run(history: readonly PanelMessage[], reason: AskReason, context = history, approval?: ApprovalTicket): Promise<void> {
      const question = history[history.length - 1]!;
      halt();
      if (onlyShows(question)) {
        options.observe?.({ kind: 'asked', question, reason, at: now() });
        set({ messages: history, streaming: null, status: 'idle', problem: null });
        settled(question.id, false, true);
        return;
      }
      const mine: Running = { controller: new AbortController(), questionId: question.id };
      running = mine;
      options.observe?.({ kind: 'asked', question, reason, at: now() });
      set({ messages: history, status: 'sending', problem: null, streaming: { id: nextId(), role: 'assistant', content: '', at: now() } });
      const report = (event: ChatEvent): void => options.observe?.({ kind: 'event', questionId: question.id, event, at: now() });
      try {
        const item = selections.get(question);
        const sendOptions = { ...options.sendExtras?.(), ...(item ? { selection: item } : {}), signal: mine.controller.signal };
        const extras = filesToSend(question).length > 0 ? await withFiles(question, transport.reads) : question.pages?.length ? { pages: question.pages } : {};
        if (running !== mine) return;
        let pending: Proposal | undefined;
        let ambiguous = false;
        for await (const event of transport.send(toWire(context, extras, transport.reads), sendOptions)) {
          if (running !== mine) return;
          let checked = event;
          if (event.type === 'proposal' && item) {
            const proposal = bindSelection(event.proposal, item);
            checked = proposal ? { type: 'proposal', proposal } : { type: 'refused', refusals: ['Action unavailable for this selection.'] };
          }
          if (approval && (checked.type === 'refused' || checked.type === 'notice')) ambiguous = true;
          if (approval && checked.type === 'proposal') {
            if (pending) {
              ambiguous = true;
              handle({ type: 'proposal', proposal: pending }, set, get, now());
            }
            pending = checked.proposal;
            report(checked);
            continue;
          }
          if (pending && checked.type === 'done') {
            if (!ambiguous) await approval?.(pending, question.content, mine.controller.signal);
            if (running !== mine) return;
            handle({ type: 'proposal', proposal: pending }, set, get, now());
          }
          handle(checked, set, get, now());
          report(checked);
          if (event.type === 'done' || event.type === 'error') break;
        }
        if (running === mine && get().streaming) settle(set, get, { status: 'idle' });
      } catch {
        if (running === mine) {
          settle(set, get, { status: 'failed', problem: { code: 'network' } });
          report({ type: 'error', code: 'network' });
        }
      } finally {
        if (running === mine) {
          running = null;
          settled(question.id, false);
        }
      }
    }

    async function ask(history: readonly PanelMessage[], message: PanelMessage, reason: AskReason, approval?: ApprovalTicket): Promise<void> {
      const item = selections.get(message);
      const local = recognise?.(message.content, item);
      const understood = local && bindSelection(local, item);
      if (!understood) return run([...history, message], reason, undefined, approval);
      halt();
      options.observe?.({ kind: 'asked', question: message, reason, at: now() });
      const proposal: Proposal = { ...understood, understoodWithoutAI: true };
      if (approval) {
        const mine: Running = { controller: new AbortController(), questionId: message.id };
        running = mine;
        set({ messages: [...history, message], status: 'sending', problem: null, streaming: null });
        try {
          await approval(proposal, message.content, mine.controller.signal);
        } catch {
          if (running === mine) {
            running = null;
            set({ status: 'failed', problem: { code: 'failed' } });
            settled(message.id, false, true);
          }
          return;
        }
        if (running !== mine) return;
        running = null;
      }
      const answer: PanelMessage = { id: nextId(), role: 'assistant', content: '', proposal, at: now() };
      set({ messages: [...history, message, answer], streaming: null, status: 'idle', problem: null });
      settled(message.id, false, true);
      return Promise.resolve();
    }

    function retryFeedback(id: string, label: string): Promise<void> {
      const { messages } = get();
      const index = messages.findIndex(m => m.id === id && m.role === 'assistant' && m.helpful === false);
      const at = questionBefore(messages, index);
      const source = messages[at];
      if (running || !source) return Promise.resolve();

      const prefix = label + ' · ';
      const request = source.content.startsWith(prefix) ? source.content.slice(prefix.length) : source.content;
      const question: PanelMessage = { ...source, id: nextId(), at: now(), content: prefix + request };
      const item = selections.get(source);
      if (item) selections.set(question, item);
      const rejected = messages[index]!;
      const previous = rejected.content || rejected.proposal?.changes.map(change => change.label).join(', ');
      const instruction = [
        'My previous answer was unhelpful. Reconsider the original request in its language.',
        'Do not repeat a rejected change or assume it was applied. Ask for clarification if intent is unclear.',
        previous && 'Rejected response (for context only) ' + JSON.stringify(previous.slice(0, 1200)),
        'Original request', request,
      ].filter(Boolean).join('\n');
      const context = [...messages.slice(0, at), { ...question, content: instruction }];
      return run([...messages, question], 'send', context);
    }

    function again(index: number): Promise<void> {
      const messages = get().messages;
      const question = questionBefore(messages, index);
      if (question < 0) return Promise.resolve();
      return run(messages.slice(0, question + 1), 'retry');
    }

    return {
      messages: options.initialMessages ?? [],
      streaming: null,
      status: 'idle',
      problem: null,
      model: null,
      send: (outgoing) => {
        if (outgoing.retryFeedbackFor) return retryFeedback(outgoing.retryFeedbackFor, outgoing.text);
        const names = outgoing.attachments?.length ? outgoing.attachments : outgoing.files?.map((file) => file.name);
        const message: PanelMessage = {
          id: nextId(),
          role: 'user',
          content: outgoing.text,
          at: now(),
          ...(names?.length ? { attachments: names } : {}),
          ...(outgoing.files?.length ? { files: outgoing.files } : {}),
          ...(outgoing.mentions?.length ? { mentions: outgoing.mentions } : {}),
          ...(outgoing.pages?.length ? { pages: outgoing.pages } : {}),
        };
        if (outgoing.selection !== undefined) {
          const item = readSelection(outgoing.selection);
          if (!item) throw new Error('Invalid chat selection');
          selections.set(message, item);
        }
        const plain = !names?.length && !outgoing.mentions?.length && !outgoing.pages?.length && !outgoing.files?.length;
        return ask(get().messages, message, 'send', plain ? outgoing.approval : undefined);
      },
      stop: () => {
        const active = running;
        running = null;
        active?.controller.abort();
        const streaming = get().streaming;
        if (worthKeeping(streaming)) set({ streaming: { ...streaming, stopped: true } });
        settle(set, get, { status: 'idle' });
        if (active) settled(active.questionId, true);
      },
      retryLast: () => again(get().messages.length - 1),
      clear: () => {
        halt();
        set({ messages: [], streaming: null, status: 'idle', problem: null, model: null, usage: null });
      },
      editQuestion: (messageId, text) => {
        const messages = get().messages;
        const index = messages.findIndex((message) => message.id === messageId && message.role === 'user');
        if (index < 0) return Promise.resolve();
        const original = messages[index]!;
        const message: PanelMessage = { ...original, id: nextId(), content: text, at: now(), editedFrom: original.id };
        const item = selections.get(original);
        if (item) selections.set(message, item);
        return ask(messages.slice(0, index), message, 'edit');
      },
      answerAgain: (messageId) => again(get().messages.findIndex((message) => message.id === messageId)),
      rate: (messageId, helpful, note) => {
        const messages = get().messages.map((message) => {
          if (message.id !== messageId || message.role !== 'assistant') return message;
          const { helpful: _was, helpfulNote: _wasNote, ...rest } = message;
          if (helpful === null) return rest;
          return note ? { ...rest, helpful, helpfulNote: note } : { ...rest, helpful };
        });
        set({ messages });
      },
      restore: (messages) => {
        if (running) return false;
        set({ messages, streaming: null, status: 'idle', problem: null });
        return true;
      },
      attachPreviews: (messageId, previews) => {
        const messages = get().messages;
        const index = messages.findIndex((message) => message.id === messageId);
        const files = messages[index]?.files;
        if (!files || !previews.some((preview) => preview !== null)) return;
        const next = [...messages];
        next[index] = { ...messages[index]!, files: files.map((file, at) => (previews[at] ? { ...file, preview: previews[at]! } : file)) };
        set({ messages: next });
      },
    };
  });
}
