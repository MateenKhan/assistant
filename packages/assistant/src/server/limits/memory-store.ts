import { NO_EXPIRY, type LimitStore } from './store';

type Entry = { value: number; expiresAt: number };

export type MemoryStoreOptions = {
  now?: () => Date;
};

export function createMemoryStore(options: MemoryStoreOptions = {}): LimitStore {
  const now = options.now ?? (() => new Date());
  const entries = new Map<string, Entry>();
  const live = (key: string): Entry | undefined => {
    const entry = entries.get(key);
    if (entry && entry.expiresAt <= now().getTime()) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };
  return {
    async increment(key, by, ttlSeconds) {
      const entry = live(key) ?? {
        value: 0,
        expiresAt: ttlSeconds === NO_EXPIRY ? Number.POSITIVE_INFINITY : now().getTime() + ttlSeconds * 1000,
      };
      entry.value += by;
      entries.set(key, entry);
      return entry.value;
    },
    async read(key) {
      return live(key)?.value ?? 0;
    },
  };
}
