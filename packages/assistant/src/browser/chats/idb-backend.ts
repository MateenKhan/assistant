import {
  applyChange,
  ChatSaveError,
  inOrder,
  type ChatBackend,
  type ChatChange,
  type ScanVisit,
  type StoredChat,
  type StoredMessage,
} from './chat-backend';
import { CHAT_FORMAT_VERSION, type ChatHead, type SavedNote } from './chat-format';

export type IdbBackendSettings = {
  name?: string;
  factory?: IDBFactory;
  channel?: (name: string) => BroadcastChannel | null;
  scanPage?: number;
};

export const CHATS_DATABASE = 'assistant-chats';

const HEADS = 'heads';
const NOTES = 'notes';
const MESSAGES = 'messages';
const ALL_STORES = [HEADS, NOTES, MESSAGES];

type MessageRow = StoredMessage & { chatId: string; id: string };

function fail(error: unknown, words: string): ChatSaveError {
  const name = (error as { name?: string } | null)?.name;
  return new ChatSaveError(name === 'QuotaExceededError' ? 'full' : 'unavailable', words);
}

function asked<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(fail(request.error, 'A saved chat could not be read.'));
  });
}

function finished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(fail(transaction.error, 'A chat could not be saved.'));
    transaction.onerror = () => reject(fail(transaction.error, 'A chat could not be saved.'));
  });
}

function chatRange(id: string): IDBKeyRange {
  return IDBKeyRange.bound([id, ''], [id, '\uffff']);
}

function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(name, CHAT_FORMAT_VERSION);
    } catch (error) {
      reject(fail(error, 'Chats cannot be saved on this device.'));
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HEADS)) db.createObjectStore(HEADS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(NOTES)) db.createObjectStore(NOTES);
      if (!db.objectStoreNames.contains(MESSAGES)) db.createObjectStore(MESSAGES, { keyPath: ['chatId', 'id'] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(fail(request.error, 'Chats cannot be saved on this device.'));
    request.onblocked = () => reject(new ChatSaveError('unavailable', 'The saved chats are held by another window.'));
  });
}

function defaultChannel(name: string): BroadcastChannel | null {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
}

export function createIdbBackend(settings: IdbBackendSettings = {}): ChatBackend {
  const name = settings.name ?? CHATS_DATABASE;
  const scanPage = settings.scanPage ?? 400;
  const listeners = new Set<(chatId: string) => void>();
  let opening: Promise<IDBDatabase> | null = null;
  let channel: BroadcastChannel | null = null;
  let closed = false;

  function tell(chatId: string): void {
    channel?.postMessage(chatId);
  }

  function listen(): void {
    if (channel || closed) return;
    channel = (settings.channel ?? defaultChannel)(`${name}-changes`);
    if (!channel) return;
    channel.onmessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') for (const listener of listeners) listener(event.data);
    };
  }

  function database(): Promise<IDBDatabase> {
    if (opening) return opening;
    const factory = settings.factory ?? (typeof indexedDB === 'undefined' ? undefined : indexedDB);
    if (!factory) return Promise.reject(new ChatSaveError('unavailable', 'Chats cannot be saved on this device.'));
    const mine = openDatabase(factory, name).then((db) => {
      db.onversionchange = () => {
        db.close();
        if (opening === mine) opening = null;
      };
      return db;
    });
    opening = mine;
    mine.catch(() => {
      if (opening === mine) opening = null;
    });
    return mine;
  }

  async function begin(mode: IDBTransactionMode, stores: readonly string[] = ALL_STORES): Promise<IDBTransaction> {
    const db = await database();
    try {
      return db.transaction([...stores], mode);
    } catch (error) {
      opening = null;
      throw fail(error, 'The saved chats could not be opened.');
    }
  }

  async function write(id: string, change: ChatChange): Promise<ChatHead | undefined> {
    const transaction = await begin('readwrite');
    const heads = transaction.objectStore(HEADS);
    const messages = transaction.objectStore(MESSAGES);
    const completed = finished(transaction);
    let head: ChatHead | undefined;
    const reading = heads.get(id);
    reading.onsuccess = () => {
      head = applyChange(reading.result as ChatHead | undefined, change);
      if (!head) return;
      heads.put(head);
      if (change.notes) transaction.objectStore(NOTES).put([...change.notes], id);
      if (change.emptyFirst) messages.delete(chatRange(id));
      for (const stored of change.put ?? []) {
        const row: MessageRow = { chatId: id, id: stored.message.id, order: stored.order, message: stored.message };
        messages.put(row);
      }
    };
    await completed;
    if (head) tell(id);
    return head;
  }

  async function read(id: string): Promise<StoredChat | undefined> {
    const transaction = await begin('readonly');
    const head = asked(transaction.objectStore(HEADS).get(id) as IDBRequest<ChatHead | undefined>);
    const notes = asked(transaction.objectStore(NOTES).get(id) as IDBRequest<SavedNote[] | undefined>);
    const rows = asked(transaction.objectStore(MESSAGES).getAll(chatRange(id)) as IDBRequest<MessageRow[]>);
    const [foundHead, foundNotes, foundRows] = await Promise.all([head, notes, rows]);
    if (!foundHead) return undefined;
    return {
      head: foundHead,
      notes: foundNotes ?? [],
      messages: inOrder(foundRows.map((row) => ({ order: row.order, message: row.message }))),
    };
  }

  async function scan(visit: ScanVisit, signal?: AbortSignal): Promise<void> {
    let after: IDBValidKey | null = null;
    for (;;) {
      if (signal?.aborted) return;
      const transaction = await begin('readonly', [MESSAGES]);
      const range: IDBKeyRange | null = after === null ? null : IDBKeyRange.lowerBound(after, true);
      const rows: MessageRow[] = await asked(transaction.objectStore(MESSAGES).getAll(range, scanPage) as IDBRequest<MessageRow[]>);
      for (const row of rows) if (!visit(row.chatId, row.message)) return;
      const last: MessageRow | undefined = rows[rows.length - 1];
      if (!last || rows.length < scanPage) return;
      after = [last.chatId, last.id];
    }
  }

  return {
    heads: async () => {
      const transaction = await begin('readonly', [HEADS]);
      return asked(transaction.objectStore(HEADS).getAll() as IDBRequest<ChatHead[]>);
    },
    read,
    write,
    remove: async (id) => {
      const transaction = await begin('readwrite');
      const completed = finished(transaction);
      transaction.objectStore(HEADS).delete(id);
      transaction.objectStore(NOTES).delete(id);
      transaction.objectStore(MESSAGES).delete(chatRange(id));
      await completed;
      tell(id);
    },
    scan,
    watch: (listener) => {
      listeners.add(listener);
      listen();
      return () => listeners.delete(listener);
    },
    close: () => {
      closed = true;
      channel?.close();
      channel = null;
      listeners.clear();
      void opening?.then((db) => db.close()).catch(() => undefined);
      opening = null;
    },
  };
}
