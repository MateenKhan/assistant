import type { ChatsState } from './chats-store';
import type { PanelMessage } from '../../chat/panel/conversation-store';

type ChatStore = {
  getState(): ChatsState;
  subscribe(listener: (state: ChatsState) => void): () => void;
};

export type SyncMessage = {
  id: string;
  role: PanelMessage['role'];
  text: string;
  at: number;
  files: { name: string; size: number; blob?: Blob }[];
};

export type ChatBatch = { chatId: string; messages: SyncMessage[] };
export type ChatSyncOptions = {
  enabled: boolean;
  batchSize?: number;
  delayMs?: number;
  roles?: readonly PanelMessage['role'][];
  includeText?: boolean;
  files?: 'none' | 'names' | 'originals';
  filter?: (message: PanelMessage) => boolean;
  send(batch: ChatBatch, signal: AbortSignal): Promise<void>;
  onStatus?: (state: 'pending' | 'saved' | 'retrying') => void;
};

// Only new messages enter the queue. Opening a chat must not publish local history or drafts.
export function connectChatSync(store: ChatStore, options: ChatSyncOptions): () => void {
  if (!options.enabled) return () => undefined;
  const size = positive(options.batchSize, 10);
  const delay = positive(options.delayMs, 300);
  const stop = new AbortController();
  const queue = new Map<string, Map<string, SyncMessage>>();
  const watching = new Map<string, () => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let failures = 0;

  function schedule() {
    if (stop.signal.aborted || running || timer || !queue.size) return;
    const wait = failures ? Math.min(60000, 1000 * 2 ** (failures - 1)) : delay;
    timer = setTimeout(() => {
      timer = undefined;
      void flush();
    }, wait);
  }

  async function flush() {
    const first = queue.entries().next().value;
    if (!first || stop.signal.aborted) return;
    const [chatId, pending] = first;
    const messages = Array.from(pending.values()).slice(0, size);
    running = true;
    try {
      await options.send({ chatId, messages }, stop.signal);
      for (const message of messages) {
        if (pending.get(message.id) === message) pending.delete(message.id);
      }
      failures = 0;
    } catch {
      failures += 1;
    } finally {
      queue.delete(chatId);
      if (pending.size) queue.set(chatId, pending);
      running = false;
      schedule();
      if (!stop.signal.aborted) options.onStatus?.(failures ? 'retrying' : queue.size ? 'pending' : 'saved');
    }
  }

  function enqueue(chatId: string, message: PanelMessage) {
    if (options.roles && !options.roles.includes(message.role)) return;
    if (options.filter && !options.filter(message)) return;
    const files: SyncMessage['files'] = [];
    if (options.files === 'names' || options.files === 'originals') {
      for (const file of message.files ?? []) {
        files.push({ name: file.name, size: file.size, ...(options.files === 'originals' && file.file ? { blob: file.file } : {}) });
      }
    }
    const pending = queue.get(chatId) ?? new Map<string, SyncMessage>();
    pending.set(message.id, { id: message.id, role: message.role, text: options.includeText === false ? '' : syncText(message), at: message.at ?? Date.now(), files });
    queue.set(chatId, pending);
    schedule();
    options.onStatus?.('pending');
  }

  function watch({ active, activeId, busyIds }: ChatsState) {
    for (const [id, release] of watching) {
      if (id !== activeId && !busyIds.includes(id)) {
        // The store can mark a background chat idle before its final message listener runs.
        queueMicrotask(() => {
          const now = store.getState();
          if (now.activeId !== id && !now.busyIds.includes(id) && watching.get(id) === release) {
            release();
            watching.delete(id);
          }
        });
      }
    }
    if (!active || !activeId || watching.has(activeId)) return;
    watching.set(activeId, active.subscribe((now, before) => {
      if (now.messages === before.messages || stop.signal.aborted) return;
      const previous = new Map(before.messages.map(message => [message.id, message]));
      for (const message of now.messages) {
        const old = previous.get(message.id);
        if (!old || old.content !== message.content) enqueue(activeId, message);
      }
    }));
  }

  watch(store.getState());
  const unsubscribe = store.subscribe(watch);
  return () => {
    stop.abort();
    clearTimeout(timer);
    unsubscribe();
    for (const release of watching.values()) release();
    watching.clear();
    queue.clear();
  };
}

function syncText(message: PanelMessage): string {
  if (message.content || message.role !== 'assistant') return message.content;
  // Local actions often render a card instead of prose. Never export executable arguments.
  return [
    ...(message.proposal?.changes.map(change => change.label) ?? []),
    ...(message.proposal?.openQuestions ?? []),
    ...(message.cards?.map(card => typeof card.title === 'string' ? card.title : '') ?? []),
  ].filter(Boolean).join('\n');
}

function positive(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : fallback;
}
