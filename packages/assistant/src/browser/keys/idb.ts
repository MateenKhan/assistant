export const STORE_NAMES = ['meta', 'secrets', 'prefs'] as const;

export type StoreName = (typeof STORE_NAMES)[number];

export type IdbStore = {
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  set(store: StoreName, key: string, value: unknown): Promise<void>;
  remove(store: StoreName, key: string): Promise<void>;
  keys(store: StoreName): Promise<string[]>;
};

function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => {
      for (const store of STORE_NAMES) {
        if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('The key store could not be opened.'));
    request.onblocked = () => reject(new Error('The key store is held open by another tab.'));
  });
}

export function createIdbStore(factory: IDBFactory, name: string): IdbStore {
  async function run<T>(store: StoreName, mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await openDatabase(factory, name);
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode);
        const request = act(transaction.objectStore(store));
        transaction.oncomplete = () => resolve(request.result as T);
        transaction.onabort = () => reject(new Error('A key store write was abandoned.'));
        transaction.onerror = () => reject(new Error('A key store request failed.'));
      });
    } finally {
      db.close();
    }
  }

  return {
    get: <T>(store: StoreName, key: string) => run<T | undefined>(store, 'readonly', (s) => s.get(key)),
    set: (store, key, value) => run<void>(store, 'readwrite', (s) => s.put(value, key)).then(() => undefined),
    remove: (store, key) => run<void>(store, 'readwrite', (s) => s.delete(key)).then(() => undefined),
    keys: (store) => run<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys()).then((keys) => keys.map(String)),
  };
}
