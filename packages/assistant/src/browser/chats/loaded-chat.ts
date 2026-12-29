import type { StoreApi } from 'zustand/vanilla';
import {
  createConversationStore,
  type ConversationState,
  type ConversationStep,
  type PanelMessage,
} from '../../chat/panel/conversation-store';
import type { ChatTransport } from '../keys/chat-transport';
import type { HeadCounts, StoredChat, StoredMessage } from './chat-backend';
import type { ChatHead, SavedMessage, SavedNote, SavedReplaced } from './chat-format';
import { lastAnswerAt } from './chat-info';
import {
  applyEvent,
  closeTurn,
  isShown,
  mergeMessages,
  messageBytes,
  panelFromSaved,
  startTurn,
  type TurnFacts,
} from './chat-record';
import { clampName, clampTitle, hasAllWords, nameFrom, titleFrom } from './chat-words';
import type { ChatsSettings } from './chats-settings';
import { browserPreview } from './picture-preview';
import { isPreview } from './preview-rule';

export type LoadedHooks = {
  head(): ChatHead | undefined;
  patchHead(patch: Partial<ChatHead>): void;
  saveMessages(records: readonly StoredMessage[], add: HeadCounts): void;
  saveNotes(notes: readonly SavedNote[]): void;
  busy(on: boolean): void;
};

export type Restored = { records: StoredMessage[]; add: HeadCounts; notes: SavedNote[] };

export type LoadedChat = {
  readonly id: string;
  readonly conversation: StoreApi<ConversationState>;
  whole(): { notes: readonly SavedNote[]; messages: readonly SavedMessage[] };
  empty(): boolean;
  busy(): boolean;
  find(words: readonly string[]): SavedMessage | undefined;
  clear(): () => Restored | null;
  replace(stored: StoredChat): boolean;
  close(): void;
};

export type LoadedChatInput = {
  id: string;
  transport: ChatTransport;
  settings: ChatsSettings;
  stored: StoredChat | null;
  hooks: LoadedHooks;
};

type Books = {
  saved: SavedMessage[];
  notes: SavedNote[];
  orders: Map<string, number>;
  sizes: Map<string, number>;
  nextOrder: number;
};

function booksOf(stored: StoredChat | null): Books {
  const messages = stored?.messages ?? [];
  let nextOrder = 0;
  for (const item of messages) nextOrder = Math.max(nextOrder, item.order + 1);
  return {
    saved: messages.map((item) => item.message),
    notes: stored?.notes ?? [],
    orders: new Map(messages.map((item) => [item.message.id, item.order])),
    sizes: new Map(messages.map((item) => [item.message.id, messageBytes(item.message)])),
    nextOrder,
  };
}

function shownOf(saved: readonly SavedMessage[]): PanelMessage[] {
  return saved.filter(isShown).map(panelFromSaved);
}

function seenOf(panel: readonly PanelMessage[]): Map<string, PanelMessage> {
  return new Map(panel.map((message) => [message.id, message]));
}

export function createLoadedChat(input: LoadedChatInput): LoadedChat {
  const { id, settings, hooks } = input;
  let books = booksOf(input.stored);
  let turn: TurnFacts | null = null;
  let reason: SavedReplaced = 'retry';
  let quiet = false;
  let wasBusy = false;

  function record(changed: readonly string[]): void {
    if (changed.length === 0) return;
    const wanted = new Set(changed);
    const records: StoredMessage[] = [];
    const add: HeadCounts = { messageCount: 0, questionCount: 0, bytes: 0 };
    for (const message of books.saved) {
      if (!wanted.has(message.id)) continue;
      let order = books.orders.get(message.id);
      if (order === undefined) {
        order = books.nextOrder;
        books.nextOrder += 1;
        books.orders.set(message.id, order);
        add.messageCount += 1;
        if (message.who === 'person') add.questionCount += 1;
      }
      const bytes = messageBytes(message);
      add.bytes += bytes - (books.sizes.get(message.id) ?? 0);
      books.sizes.set(message.id, bytes);
      records.push({ order, message });
    }
    hooks.saveMessages(records, add);
  }

  function nameFromQuestion(question: string): void {
    const head = hooks.head();
    if (!head || head.title !== '') return;
    const name = head.nameByHand ? '' : nameFrom(question, settings.naming);
    hooks.patchHead({ title: titleFrom(question, settings.naming), ...(name === '' ? {} : { name }) });
  }

  function finish(step: Extract<ConversationStep, { kind: 'settled' }>): void {
    if (turn?.questionId !== step.questionId) return;
    const facts = turn;
    turn = null;
    const closed = closeTurn(books.saved, facts, step.stopped, step.withoutModel, step.at);
    books.saved = closed.list;
    record(closed.changed);
    const head = hooks.head();
    if (!head) return;
    const patch: Partial<ChatHead> = { lastUsedAt: step.at };
    const topic = facts.answer.topic;
    if (topic !== null) {
      const moved = head.topics[head.topics.length - 1] !== topic;
      patch.topics = [...head.topics.filter((known) => known !== topic), topic];
      if (moved && !head.nameByHand && facts.name !== null) patch.name = clampName(facts.name, settings.naming);
      if (moved && facts.title !== null) patch.title = clampTitle(facts.title, settings.naming);
    }
    if (facts.answer.language !== null) patch.language = facts.answer.language;
    hooks.patchHead(patch);
    const nextNotes = facts.notes ?? (facts.answer.note ? [...books.notes, facts.answer.note] : null);
    if (!nextNotes) return;
    books.notes = [...nextNotes];
    hooks.saveNotes(books.notes);
  }

  async function previewOf(file: NonNullable<PanelMessage['files']>[number]): Promise<string | null> {
    if (file.preview !== undefined || !file.file) return null;
    try {
      const made = await (settings.makePreview ?? browserPreview)(file.file, { maxSide: settings.previewMaxSide, maxBytes: settings.previewMaxBytes });
      return isPreview(made) ? made : null;
    } catch {
      return null;
    }
  }

  async function keepPreviews(question: PanelMessage): Promise<void> {
    if (!settings.keepPreviews || !question.files?.length) return;
    const previews = await Promise.all(question.files.map(previewOf));
    conversation.getState().attachPreviews(question.id, previews);
  }

  const STEPS: { [K in ConversationStep['kind']]: (step: Extract<ConversationStep, { kind: K }>) => void } = {
    asked: (step) => {
      reason = step.reason === 'edit' ? 'edit' : 'retry';
      turn = startTurn(step.question.id, step.at);
      nameFromQuestion(step.question.content.trim() === '' ? (step.question.attachments?.[0] ?? '') : step.question.content);
      void keepPreviews(step.question);
    },
    event: (step) => {
      if (turn?.questionId === step.questionId) turn = applyEvent(turn, step.event, step.at);
    },
    settled: finish,
  };

  const firstPanel = shownOf(books.saved);
  let seen = seenOf(firstPanel);

  const conversation = createConversationStore(input.transport, {
    ...(settings.parseWithoutAI ? { parseWithoutAI: settings.parseWithoutAI } : {}),
    actionInputs: settings.actionInputs,
    actionRecognition: settings.actionRecognition,
    initialMessages: firstPanel,
    now: settings.now,
    observe: (step) => (STEPS[step.kind] as (step: ConversationStep) => void)(step),
    sendExtras: () => {
      const answered = lastAnswerAt({ messages: books.saved });
      return { ...(books.notes.length > 0 ? { notes: books.notes } : {}), ...(answered === null ? {} : { lastAnswerAt: answered }) };
    },
  });

  function sync(): void {
    const panel = conversation.getState().messages;
    const merged = mergeMessages(books.saved, panel, seen, reason, settings.now());
    books.saved = merged.list;
    seen = seenOf(panel);
    record(merged.changed);
    if (merged.changed.length > 0) hooks.patchHead({ lastUsedAt: settings.now() });
  }

  const unsubscribe = conversation.subscribe((state, before) => {
    const busy = state.status === 'sending' || state.status === 'streaming';
    if (busy !== wasBusy) {
      wasBusy = busy;
      hooks.busy(busy);
    }
    if (!quiet && state.messages !== before.messages) sync();
  });

  function show(panel: readonly PanelMessage[]): boolean {
    quiet = true;
    const done = conversation.getState().restore(panel);
    quiet = false;
    if (done) seen = seenOf(panel);
    return done;
  }

  return {
    id,
    conversation,
    whole: () => ({ notes: books.notes, messages: books.saved }),
    empty: () => books.saved.length === 0 && conversation.getState().messages.length === 0,
    busy: () => wasBusy,
    find: (words) => books.saved.find((message) => message.replaced === null && hasAllWords(message.text, words)),
    clear: () => {
      const before = books;
      const panel = conversation.getState().messages;
      turn = null;
      quiet = true;
      conversation.getState().clear();
      quiet = false;
      books = booksOf(null);
      seen = new Map();
      return () => {
        if (books.saved.length > 0 || !show(panel)) return null;
        books = before;
        const add: HeadCounts = { messageCount: 0, questionCount: 0, bytes: 0 };
        const records = books.saved.map((message) => {
          add.messageCount += 1;
          if (message.who === 'person') add.questionCount += 1;
          add.bytes += books.sizes.get(message.id) ?? 0;
          return { order: books.orders.get(message.id) ?? 0, message };
        });
        return { records, add, notes: books.notes };
      };
    },
    replace: (stored) => {
      if (wasBusy || turn) return false;
      const next = booksOf(stored);
      if (!show(shownOf(next.saved))) return false;
      books = next;
      return true;
    },
    close: () => {
      unsubscribe();
      turn = null;
      quiet = true;
      conversation.getState().clear();
    },
  };
}
