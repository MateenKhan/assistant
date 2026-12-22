import type { ChatHead, SavedMessage, SavedNote } from './chat-format';

export type StoredMessage = { order: number; message: SavedMessage };

export type StoredChat = { head: ChatHead; notes: SavedNote[]; messages: StoredMessage[] };

export type HeadCounts = Pick<ChatHead, 'messageCount' | 'questionCount' | 'bytes'>;

export type ChatChange = {
  create?: ChatHead;
  head?: Partial<ChatHead>;
  add?: Partial<HeadCounts>;
  notes?: readonly SavedNote[];
  put?: readonly StoredMessage[];
  emptyFirst?: boolean;
};

export type ScanVisit = (chatId: string, message: SavedMessage) => boolean;

export type ChatBackend = {
  heads(): Promise<ChatHead[]>;
  read(id: string): Promise<StoredChat | undefined>;
  write(id: string, change: ChatChange): Promise<ChatHead | undefined>;
  remove(id: string): Promise<void>;
  scan(visit: ScanVisit, signal?: AbortSignal): Promise<void>;
  watch(listener: (chatId: string) => void): () => void;
  close(): void;
};

export type SaveProblem = 'full' | 'unavailable';

export class ChatSaveError extends Error {
  readonly kind: SaveProblem;

  constructor(kind: SaveProblem, message: string) {
    super(message);
    this.name = 'ChatSaveError';
    this.kind = kind;
  }
}

export function saveProblemOf(error: unknown): SaveProblem {
  return error instanceof ChatSaveError ? error.kind : 'unavailable';
}

const COUNT_KEYS: readonly (keyof HeadCounts)[] = ['messageCount', 'questionCount', 'bytes'];

export function applyChange(existing: ChatHead | undefined, change: ChatChange): ChatHead | undefined {
  const base = existing ?? change.create;
  if (!base) return undefined;
  const head: ChatHead = { ...base, ...change.head };
  for (const key of COUNT_KEYS) head[key] = Math.max(0, head[key] + (change.add?.[key] ?? 0));
  return head;
}

export function inOrder(messages: readonly StoredMessage[]): StoredMessage[] {
  return [...messages].sort(
    (a, b) => a.order - b.order || a.message.at - b.message.at || (a.message.id < b.message.id ? -1 : a.message.id > b.message.id ? 1 : 0),
  );
}

type MemoryChat = { head: ChatHead; notes: SavedNote[]; messages: Map<string, StoredMessage> };

export function createMemoryBackend(): ChatBackend {
  const chats = new Map<string, MemoryChat>();
  return {
    heads: async () => [...chats.values()].map((chat) => ({ ...chat.head })),
    read: async (id) => {
      const chat = chats.get(id);
      if (!chat) return undefined;
      return structuredClone({ head: chat.head, notes: chat.notes, messages: inOrder([...chat.messages.values()]) });
    },
    write: async (id, change) => {
      const before = chats.get(id);
      const head = applyChange(before?.head, change);
      if (!head) return undefined;
      const chat: MemoryChat = before ?? { head, notes: [], messages: new Map() };
      chat.head = head;
      if (change.notes) chat.notes = structuredClone([...change.notes]);
      if (change.emptyFirst) chat.messages.clear();
      for (const stored of change.put ?? []) chat.messages.set(stored.message.id, structuredClone(stored));
      chats.set(id, chat);
      return { ...head };
    },
    remove: async (id) => {
      chats.delete(id);
    },
    scan: async (visit, signal) => {
      for (const [id, chat] of chats) {
        for (const stored of inOrder([...chat.messages.values()])) {
          if (signal?.aborted || !visit(id, stored.message)) return;
        }
      }
    },
    watch: () => () => undefined,
    close: () => undefined,
  };
}
