import { databaseName } from './storage-keys';
export type TakeKind = 'video' | 'photo';

export type TakeRecord = {
  readonly id: string;
  readonly name: string;
  readonly kind: TakeKind;
  readonly at: number;
  readonly durationMs: number;
  readonly startMs: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly blob: Blob;
  readonly thumb: Blob | null;
  readonly hasAudio?: boolean;
};

export type FileRecord = { readonly id: string; readonly name: string; readonly blob: Blob };

type StoredBytes = { readonly bytes: ArrayBuffer; readonly type: string };
type StoredTake = Omit<TakeRecord, 'blob' | 'thumb'> & { readonly media: StoredBytes; readonly thumbMedia: StoredBytes | null };
type StoredFile = Omit<FileRecord, 'blob'> & { readonly media: StoredBytes };
type LegacyTake = TakeRecord & { readonly media?: undefined };
type LegacyFile = FileRecord & { readonly media?: undefined };

const DB_VERSION = 1;
const TAKES = 'takes';
const FILES = 'files';
const STATE = 'state';

export type KeptStore = {
  readonly lasting: boolean;
  putTake: (take: TakeRecord, bytes?: ArrayBuffer) => Promise<void>;
  takes: () => Promise<TakeRecord[]>;
  deleteTake: (id: string) => Promise<void>;
  putFile: (file: FileRecord) => Promise<void>;
  file: (id: string) => Promise<FileRecord | null>;
  putState: (key: string, value: unknown) => Promise<void>;
  state: (key: string) => Promise<unknown>;
};

function memoryStore(): KeptStore {
  const takes = new Map<string, TakeRecord>();
  const files = new Map<string, FileRecord>();
  const states = new Map<string, unknown>();
  return {
    lasting: false,
    putTake: async (take) => {
      takes.set(take.id, take);
    },
    takes: async () => [...takes.values()],
    deleteTake: async (id) => {
      takes.delete(id);
    },
    putFile: async (file) => {
      files.set(file.id, file);
    },
    file: async (id) => files.get(id) ?? null,
    putState: async (key, value) => {
      states.set(key, value);
    },
    state: async (key) => states.get(key),
  };
}

function asPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName(), DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TAKES)) db.createObjectStore(TAKES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STATE)) db.createObjectStore(STATE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The take storage is held by another tab.'));
  });
}

function fromStored(stored: StoredBytes): Blob {
  return new Blob([stored.bytes], { type: stored.type });
}

async function storedTake(take: TakeRecord, bytes: ArrayBuffer | undefined): Promise<StoredTake> {
  const { blob, thumb, ...facts } = take;
  const media = { bytes: bytes ?? (await blob.arrayBuffer()), type: blob.type };
  const thumbMedia = thumb ? { bytes: await thumb.arrayBuffer(), type: thumb.type } : null;
  return { ...facts, media, thumbMedia };
}

function keptTake(stored: StoredTake | LegacyTake): TakeRecord {
  if (!stored.media) return stored;
  const { media, thumbMedia, ...facts } = stored;
  return { ...facts, blob: fromStored(media), thumb: thumbMedia ? fromStored(thumbMedia) : null };
}

function keptFile(stored: StoredFile | LegacyFile | undefined): FileRecord | null {
  if (!stored) return null;
  if (!stored.media) return stored;
  return { id: stored.id, name: stored.name, blob: fromStored(stored.media) };
}

function lastingStore(db: IDBDatabase): KeptStore {
  const run = <T>(name: string, mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
    asPromise(act(db.transaction(name, mode).objectStore(name)));
  return {
    lasting: true,
    putTake: async (take, bytes) => {
      const stored = await storedTake(take, bytes);
      await run(TAKES, 'readwrite', (store) => store.put(stored));
    },
    takes: async () => ((await run(TAKES, 'readonly', (store) => store.getAll())) as (StoredTake | LegacyTake)[]).map(keptTake),
    deleteTake: async (id) => {
      await run(TAKES, 'readwrite', (store) => store.delete(id));
    },
    putFile: async (file) => {
      const stored: StoredFile = { id: file.id, name: file.name, media: { bytes: await file.blob.arrayBuffer(), type: file.blob.type } };
      await run(FILES, 'readwrite', (store) => store.put(stored));
    },
    file: async (id) => keptFile((await run(FILES, 'readonly', (store) => store.get(id))) as StoredFile | LegacyFile | undefined),
    putState: async (key, value) => {
      await run(STATE, 'readwrite', (store) => store.put(value, key));
    },
    state: async (key) => run(STATE, 'readonly', (store) => store.get(key)),
  };
}

let opened: Promise<KeptStore> | null = null;

export function keptStore(): Promise<KeptStore> {
  if (opened) return opened;
  opened = (typeof indexedDB === 'undefined' ? Promise.reject(new Error('no storage')) : openDatabase())
    .then(lastingStore)
    .catch(() => memoryStore());
  return opened;
}
