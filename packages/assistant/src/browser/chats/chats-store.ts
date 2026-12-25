import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ConversationState } from '../../chat/panel/conversation-store';
import { LIBRARY_VERSION } from '../../library-version';
import type { ChatTransport } from '../keys/chat-transport';
import { applyChange, createMemoryBackend, saveProblemOf, type ChatBackend } from './chat-backend';
import { exportChats, importChats, type ExportedFile, type ExportKind } from './chat-export';
import { chatOf, headOf, type ChatHead, type SavedChat, type SavedSummary } from './chat-format';
import { chatInfo, plainSummary, summaryIsOld, type ChatInfo } from './chat-info';
import { messageBytes } from './chat-record';
import { searchChats, type ChatHit, type SearchOptions } from './chat-search';
import { firstWords, handName } from './chat-words';
import { resolveChatsSettings, type ChatsSettingsInput } from './chats-settings';
import { createIdbBackend } from './idb-backend';
import { createLoadedChat, type LoadedChat } from './loaded-chat';
import { createSaveQueue, type Saving } from './save-queue';

export type ChatUndo = { kind: 'delete' | 'clear'; chatId: string; name: string; until: number };

export type ImportReport = { added: number; problems: string[] };

export type ChatsState = {
  ready: boolean;
  chats: readonly ChatHead[];
  activeId: string | null;
  active: StoreApi<ConversationState> | null;
  busyIds: readonly string[];
  saving: Saving;
  undo: ChatUndo | null;
  newChat: () => string;
  open: (id: string) => Promise<void>;
  rename: (id: string, name: string) => void;
  pin: (id: string, on: boolean) => void;
  remove: (id: string) => void;
  clear: (id: string) => Promise<void>;
  undoLast: () => void;
  search: (query: string, options?: SearchOptions) => Promise<ChatHit[]>;
  info: (id: string) => Promise<ChatInfo | null>;
  exportChat: (id: string, kind: ExportKind) => Promise<ExportedFile | null>;
  exportAll: (kind: ExportKind) => Promise<ExportedFile>;
  importChats: (text: string) => Promise<ImportReport>;
  getDraft: (id: string) => string;
  setDraft: (id: string, text: string) => void;
  close: () => void;
};

type PendingUndo = { back: () => void; done: () => void; timer: ReturnType<typeof setTimeout> };

const REFRESH_MS = 150;
const PURGE_SLACK_MS = 60_000;

function byPinnedThenRecent(a: ChatHead, b: ChatHead): number {
  return Number(b.pinned) - Number(a.pinned) || b.lastUsedAt - a.lastUsedAt;
}

function backendFor(choice: 'device' | 'memory' | ChatBackend, databaseName: string): ChatBackend {
  if (choice === 'memory') return createMemoryBackend();
  return choice === 'device' ? createIdbBackend({ name: databaseName }) : choice;
}

export function createChatsStore(transport: ChatTransport, input: ChatsSettingsInput = {}): StoreApi<ChatsState> {
  const settings = resolveChatsSettings(input);
  const backend = backendFor(settings.backend, settings.databaseName);
  const heads = new Map<string, ChatHead>();
  const loaded = new Map<string, LoadedChat>();
  const loading = new Map<string, Promise<LoadedChat | null>>();
  const busy = new Set<string>();
  const stale = new Set<string>();
  const drafts = new Map<string, string>();
  const infoRuns = new Map<string, Promise<ChatInfo | null>>();
  let pendingUndo: PendingUndo | null = null;
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let unwatch: () => void = () => undefined;
  let closed = false;

  const store = createStore<ChatsState>()(() => ({
    ready: false,
    chats: [],
    activeId: null,
    active: null,
    busyIds: [],
    saving: { state: 'saved', unsavedIds: [], previewsLeftOut: false },
    undo: null,
    newChat,
    open,
    rename,
    pin,
    remove,
    clear,
    undoLast,
    search,
    info,
    exportChat: async (id, kind) => {
      const chat = await whole(id);
      return chat ? exportChats([chat], kind, { now: settings.now(), languages: settings.languages }) : null;
    },
    exportAll,
    importChats: addImported,
    getDraft: (id) => drafts.get(id) ?? '',
    setDraft: (id, text) => {
      if (text === '') drafts.delete(id);
      else drafts.set(id, text);
    },
    close,
  }));

  const queue = createSaveQueue({
    backend,
    maxChats: settings.maxChats,
    maxBytes: settings.maxBytes,
    headFor: (id) => heads.get(id),
    onSaving: (saving) => store.setState({ saving }),
  });

  function publish(): void {
    const chats = [...heads.values()].filter((head) => head.deletedAt === null).sort(byPinnedThenRecent);
    store.setState({ chats });
  }

  function patchHead(id: string, patch: Partial<ChatHead>): void {
    const head = heads.get(id);
    if (!head) return;
    heads.set(id, { ...head, ...patch });
    queue.head(id, patch);
    publish();
  }

  function freshHead(id: string, at: number): ChatHead {
    return {
      id,
      name: settings.newChatName,
      nameByHand: false,
      title: '',
      summary: null,
      topics: [],
      language: null,
      pinned: false,
      createdAt: at,
      lastUsedAt: at,
      app: settings.app,
      appVersion: settings.appVersion,
      libraryVersion: LIBRARY_VERSION,
      messageCount: 0,
      questionCount: 0,
      bytes: 0,
      deletedAt: null,
    };
  }

  function build(id: string, stored: Parameters<typeof createLoadedChat>[0]['stored']): LoadedChat {
    const chat = createLoadedChat({
      id,
      transport,
      settings,
      stored,
      hooks: {
        head: () => heads.get(id),
        patchHead: (patch) => patchHead(id, patch),
        saveMessages: (records, add) => {
          const head = heads.get(id);
          if (head) heads.set(id, applyChange(head, { add }) ?? head);
          queue.messages(id, records, add);
        },
        saveNotes: (notes) => queue.notes(id, notes),
        busy: (on) => {
          if (on) busy.add(id);
          else busy.delete(id);
          store.setState({ busyIds: [...busy] });
          if (!on && stale.has(id)) scheduleRefresh();
        },
      },
    });
    loaded.set(id, chat);
    return chat;
  }

  function evict(): void {
    const activeId = store.getState().activeId;
    for (const [id, chat] of loaded) {
      if (loaded.size <= settings.keepLoaded) return;
      if (id === activeId || busy.has(id) || queue.pending(id)) continue;
      chat.close();
      loaded.delete(id);
    }
  }

  function load(id: string): Promise<LoadedChat | null> {
    const have = loaded.get(id);
    if (have) return Promise.resolve(have);
    const running = loading.get(id);
    if (running) return running;
    const work = (async () => {
      try {
        await queue.settled(id);
        const stored = queue.known(id) ? await backend.read(id) : undefined;
        if (closed || !heads.has(id)) return null;
        return loaded.get(id) ?? build(id, stored ?? null);
      } catch (error) {
        queue.report(saveProblemOf(error));
        return null;
      } finally {
        loading.delete(id);
      }
    })();
    loading.set(id, work);
    return work;
  }

  function activate(chat: LoadedChat): void {
    const before = store.getState().activeId;
    loaded.delete(chat.id);
    loaded.set(chat.id, chat);
    store.setState({ activeId: chat.id, active: chat.conversation });
    if (before !== null && before !== chat.id) dropIfUnused(before);
    evict();
  }

  function dropIfUnused(id: string): void {
    const chat = loaded.get(id);
    if (!chat || !chat.empty() || busy.has(id) || queue.known(id) || queue.pending(id)) return;
    chat.close();
    loaded.delete(id);
    heads.delete(id);
    drafts.delete(id);
    publish();
  }

  function newChat(): string {
    const current = loaded.get(store.getState().activeId ?? '');
    const head = current ? heads.get(current.id) : undefined;
    if (current && head && head.deletedAt === null && current.empty() && !busy.has(current.id)) return current.id;
    const id = settings.newId();
    heads.set(id, freshHead(id, settings.now()));
    activate(build(id, null));
    publish();
    return id;
  }

  async function open(id: string): Promise<void> {
    if (store.getState().activeId === id) return;
    const head = heads.get(id);
    if (!head || head.deletedAt !== null) return;
    const chat = await load(id);
    if (chat && heads.get(id)?.deletedAt === null) activate(chat);
  }

  function rename(id: string, name: string): void {
    const given = handName(name, settings.naming);
    patchHead(id, given === '' ? { nameByHand: false } : { name: given, nameByHand: true });
  }

  function pin(id: string, on: boolean): void {
    patchHead(id, { pinned: on });
  }

  function settleUndo(): void {
    const pending = pendingUndo;
    if (!pending) return;
    pendingUndo = null;
    clearTimeout(pending.timer);
    pending.done();
    store.setState({ undo: null });
  }

  function offerUndo(kind: ChatUndo['kind'], chatId: string, name: string, back: () => void, done: () => void): void {
    pendingUndo = { back, done, timer: setTimeout(settleUndo, settings.undoMs) };
    store.setState({ undo: { kind, chatId, name, until: settings.now() + settings.undoMs } });
  }

  function undoLast(): void {
    const pending = pendingUndo;
    if (!pending) return;
    pendingUndo = null;
    clearTimeout(pending.timer);
    pending.back();
    store.setState({ undo: null });
  }

  function forget(id: string): void {
    loaded.get(id)?.close();
    loaded.delete(id);
    busy.delete(id);
    heads.delete(id);
    drafts.delete(id);
  }

  function remove(id: string): void {
    const head = heads.get(id);
    if (!head || head.deletedAt !== null) return;
    settleUndo();
    loaded.get(id)?.conversation.getState().stop();
    const saved = queue.known(id) || queue.pending(id);
    if (saved) patchHead(id, { deletedAt: settings.now() });
    else heads.set(id, { ...head, deletedAt: settings.now() });
    publish();
    if (store.getState().activeId === id) newChat();
    offerUndo(
      'delete',
      id,
      head.name,
      () => {
        if (saved) patchHead(id, { deletedAt: null });
        else heads.set(id, { ...(heads.get(id) ?? head), deletedAt: null });
        publish();
        void open(id);
      },
      () => {
        forget(id);
        void queue.remove(id);
      },
    );
  }

  async function clear(id: string): Promise<void> {
    const chat = await load(id);
    const head = heads.get(id);
    if (!chat || !head || chat.empty()) return;
    settleUndo();
    const restore = chat.clear();
    queue.emptied(id);
    patchHead(id, {
      messageCount: 0,
      questionCount: 0,
      bytes: 0,
      summary: null,
      topics: [],
      title: '',
      ...(head.nameByHand ? {} : { name: settings.newChatName }),
    });
    offerUndo(
      'clear',
      id,
      head.name,
      () => {
        const back = restore();
        if (!back || !heads.has(id)) return;
        patchHead(id, { name: head.name, title: head.title, summary: head.summary, topics: head.topics, ...back.add });
        queue.messages(id, back.records, { messageCount: 0, questionCount: 0, bytes: 0 });
        queue.notes(id, back.notes);
      },
      () => undefined,
    );
  }

  async function whole(id: string): Promise<SavedChat | null> {
    const head = heads.get(id);
    if (!head) return null;
    const chat = loaded.get(id);
    if (chat) {
      const { notes, messages } = chat.whole();
      return chatOf(head, notes, messages);
    }
    try {
      await queue.settled(id);
      const stored = await backend.read(id);
      if (!stored) return chatOf(head, [], []);
      return chatOf(heads.get(id) ?? stored.head, stored.notes, stored.messages.map((item) => item.message));
    } catch (error) {
      queue.report(saveProblemOf(error));
      return null;
    }
  }

  async function freshSummary(chat: SavedChat): Promise<SavedSummary | null> {
    const words = settings.summaryWords;
    if (settings.summaryByModel && settings.summarise && chat.notes.length > 0) {
      const lastQuestion = [...chat.messages].reverse().find((message) => message.who === 'person' && message.replaced === null)?.text ?? '';
      try {
        const text = await settings.summarise({ notes: chat.notes, title: chat.title, language: chat.language, lastQuestion, maxWords: words });
        if (text && text.trim() !== '') return { text: firstWords(text, words), at: settings.now(), by: 'model' };
      } catch {
        return plain(chat);
      }
    }
    return plain(chat);
  }

  function plain(chat: SavedChat): SavedSummary | null {
    const text = plainSummary(chat, settings.summaryWords);
    return text === '' ? null : { text, at: settings.now(), by: 'notes' };
  }

  function info(id: string): Promise<ChatInfo | null> {
    const running = infoRuns.get(id);
    if (running) return running;
    const work = (async () => {
      try {
        const chat = await whole(id);
        if (!chat) return null;
        const summary = summaryIsOld(chat) ? ((await freshSummary(chat)) ?? chat.summary) : chat.summary;
        if (summary !== chat.summary) patchHead(id, { summary });
        const options = {
          ...(settings.prices ? { prices: settings.prices } : {}),
          ...(settings.contextLimit === null ? {} : { contextLimit: settings.contextLimit }),
        };
        return chatInfo({ ...chat, summary }, options);
      } finally {
        infoRuns.delete(id);
      }
    })();
    infoRuns.set(id, work);
    return work;
  }

  async function exportAll(kind: ExportKind): Promise<ExportedFile> {
    const chats: SavedChat[] = [];
    for (const head of store.getState().chats) {
      const chat = await whole(head.id);
      if (chat && chat.messages.length > 0) chats.push(chat);
    }
    return exportChats(chats, kind, { now: settings.now(), languages: settings.languages });
  }

  async function addImported(text: string): Promise<ImportReport> {
    const read = importChats(text, {
      now: settings.now(),
      newId: settings.newId,
      libraryVersion: LIBRARY_VERSION,
      app: settings.app,
      appVersion: settings.appVersion,
      naming: settings.naming,
    });
    const ids: string[] = [];
    for (const chat of read.chats) {
      const id = heads.has(chat.id) ? settings.newId() : chat.id;
      const sizes = chat.messages.map(messageBytes);
      const head = headOf({ ...chat, id }, sizes.reduce((total, size) => total + size, 0));
      heads.set(id, head);
      queue.head(id, {});
      queue.messages(
        id,
        chat.messages.map((message, order) => ({ order, message })),
        { messageCount: head.messageCount, questionCount: head.questionCount, bytes: head.bytes },
      );
      queue.notes(id, chat.notes);
      ids.push(id);
    }
    publish();
    await Promise.all(ids.map((id) => queue.settled(id)));
    return { added: ids.length, problems: read.problems };
  }

  async function search(query: string, options: SearchOptions = {}): Promise<ChatHit[]> {
    try {
      return await searchChats({
        query,
        limit: options.limit ?? settings.searchLimit,
        ...(options.signal ? { signal: options.signal } : {}),
        listed: store.getState().chats,
        headFor: (id) => heads.get(id),
        open: loaded,
        isOpen: (id) => loaded.has(id),
        scan: (visit, signal) => backend.scan(visit, signal),
      });
    } catch (error) {
      queue.report(saveProblemOf(error));
      return [];
    }
  }

  function scheduleRefresh(): void {
    if (refreshTimer !== null || closed) return;
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      void refresh();
    }, REFRESH_MS);
  }

  async function refresh(): Promise<void> {
    try {
      const fresh = await backend.heads();
      if (closed) return;
      queue.adopt(fresh);
      const known = new Set(fresh.map((head) => head.id));
      for (const head of fresh) if (!queue.pending(head.id)) heads.set(head.id, head);
      for (const id of [...heads.keys()]) {
        if (known.has(id) || queue.pending(id) || busy.has(id)) continue;
        const chat = loaded.get(id);
        if (chat && chat.empty()) continue;
        forget(id);
      }
      for (const id of [...stale]) {
        const chat = loaded.get(id);
        if (!chat) {
          stale.delete(id);
          continue;
        }
        if (busy.has(id) || queue.pending(id)) continue;
        const stored = await backend.read(id);
        if (stored && chat.replace(stored)) stale.delete(id);
      }
      publish();
      const activeId = store.getState().activeId;
      const active = activeId === null ? undefined : heads.get(activeId);
      if (!active || active.deletedAt !== null) {
        store.setState({ activeId: null, active: null });
        newChat();
      }
    } catch (error) {
      queue.report(saveProblemOf(error));
    }
  }

  async function start(): Promise<void> {
    try {
      const all = await backend.heads();
      const cutoff = settings.now() - settings.undoMs - PURGE_SLACK_MS;
      const kept: ChatHead[] = [];
      for (const head of all) {
        if (head.deletedAt !== null && head.deletedAt < cutoff) {
          void backend.remove(head.id).catch(() => undefined);
          continue;
        }
        kept.push(head);
        if (!heads.has(head.id)) heads.set(head.id, head);
      }
      queue.adopt(kept);
    } catch (error) {
      queue.report(saveProblemOf(error));
    }
    if (closed) return;
    unwatch = backend.watch((chatId) => {
      stale.add(chatId);
      scheduleRefresh();
    });
    publish();
    store.setState({ ready: true });
  }

  function close(): void {
    closed = true;
    unwatch();
    if (refreshTimer !== null) clearTimeout(refreshTimer);
    settleUndo();
    for (const chat of loaded.values()) chat.close();
    loaded.clear();
    if (typeof settings.backend === 'string') backend.close();
  }

  newChat();
  void start();
  return store;
}
