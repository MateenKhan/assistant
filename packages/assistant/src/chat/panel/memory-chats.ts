import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { ChatEntry } from '../window/chat-entry';
import type { SavedFile } from '../window/save-file';
import { createConversationStore, type ConversationOptions, type ConversationState, type PanelMessage } from './conversation-store';
import type { PanelChatInfo, PanelChatsState } from './panel-chats';

export type MemoryChatsOptions = ConversationOptions & {
  readonly nameWords?: number;
  readonly titleLetters?: number;
  readonly now?: () => number;
};

type Kept = { entry: ChatEntry; store: StoreApi<ConversationState>; byHand: boolean; startedAt: number };

export function shortName(question: string, words: number): string {
  return question.trim().split(/\s+/).slice(0, words).join(' ').replace(/[?.!,:;]+$/, '');
}

export function chatMarkdown(name: string, messages: readonly PanelMessage[]): string {
  const parts = messages.map((message) => `## ${message.role === 'user' ? 'Question' : 'Answer'}\n\n${message.content}`);
  return [`# ${name}`, ...parts].join('\n\n');
}

export function createMemoryChats(transport: ChatTransport, options: MemoryChatsOptions = {}): StoreApi<PanelChatsState> {
  const { nameWords = 2, titleLetters = 80, now = Date.now, ...conversation } = options;
  const kept = new Map<string, Kept>();
  const drafts = new Map<string, string>();
  let order: string[] = [];
  let made = 0;
  let undo: (() => void) | null = null;

  return createStore<PanelChatsState>()((set, get) => {
    const publish = (activeId: string | null = get().activeId): void => {
      const chats = order.map((id) => kept.get(id)!.entry);
      set({ chats, activeId, active: activeId === null ? null : (kept.get(activeId)?.store ?? null) });
    };
    const watch = (id: string, store: StoreApi<ConversationState>): void => {
      store.subscribe((state, before) => {
        const chat = kept.get(id);
        if (!chat || chat.store !== store || state.messages === before.messages) return;
        const first = state.messages.find((message) => message.role === 'user');
        const named = chat.byHand || !first ? {} : { name: shortName(first.content, nameWords), title: first.content.slice(0, titleLetters) };
        chat.entry = { ...chat.entry, ...named, lastUsedAt: now() };
        publish();
      });
    };
    const add = (): string => {
      made += 1;
      const id = `chat-${made}`;
      const store = createConversationStore(transport, conversation);
      kept.set(id, { entry: { id, name: '', lastUsedAt: now() }, store, byHand: false, startedAt: now() });
      order = [id, ...order];
      watch(id, store);
      return id;
    };
    const change = (id: string, patch: Partial<ChatEntry>): void => {
      const chat = kept.get(id);
      if (!chat) return;
      chat.entry = { ...chat.entry, ...patch };
      publish();
    };
    const first = add();

    return {
      chats: [kept.get(first)!.entry],
      activeId: first,
      active: kept.get(first)!.store,
      newChat: () => {
        const id = add();
        publish(id);
        return id;
      },
      open: (id) => {
        if (kept.has(id)) publish(id);
      },
      rename: (id, name) => {
        const chat = kept.get(id);
        if (chat) chat.byHand = name !== '';
        change(id, { name });
      },
      pin: (id, on) => change(id, { pinned: on }),
      remove: (id) => {
        const chat = kept.get(id);
        if (!chat) return;
        const beforeOrder = order;
        const beforeActive = get().activeId;
        chat.store.getState().stop();
        kept.delete(id);
        order = order.filter((entry) => entry !== id);
        if (order.length === 0) add();
        publish(beforeActive === id ? order[0]! : beforeActive);
        undo = () => {
          kept.set(id, chat);
          order = beforeOrder.filter((entry) => kept.has(entry));
          publish(beforeActive);
        };
      },
      clear: (id) => {
        const chat = kept.get(id);
        if (!chat) return;
        const before = { ...chat };
        chat.store.getState().stop();
        chat.store = createConversationStore(transport, conversation);
        watch(id, chat.store);
        publish();
        undo = () => {
          kept.set(id, before);
          publish();
        };
      },
      undoLast: () => {
        const back = undo;
        undo = null;
        back?.();
      },
      info: (id) => {
        const chat = kept.get(id);
        if (!chat) return Promise.resolve(null);
        const { messages, model } = chat.store.getState();
        const info: PanelChatInfo = {
          name: chat.entry.name,
          title: chat.entry.title,
          startedAt: chat.startedAt,
          lastUsedAt: chat.entry.lastUsedAt,
          questions: messages.filter((message) => message.role === 'user').length,
          answers: messages.filter((message) => message.role === 'assistant').length,
          models: model ? [{ model: model.model }] : [],
        };
        return Promise.resolve(info);
      },
      exportChat: (id, format: string) => {
        const chat = kept.get(id);
        if (!chat) return Promise.resolve(null);
        const { messages } = chat.store.getState();
        const name = chat.entry.name || 'chat';
        const file: SavedFile =
          format === 'json'
            ? { fileName: `${name}.json`, mime: 'application/json', text: JSON.stringify({ name, title: chat.entry.title ?? null, messages }, null, 2) }
            : { fileName: `${name}.md`, mime: 'text/markdown', text: chatMarkdown(name, messages) };
        return Promise.resolve(file);
      },
      getDraft: (id) => drafts.get(id) ?? '',
      setDraft: (id, text) => void drafts.set(id, text),
    };
  });
}
