import { redactSecrets } from '../redact';
import { textHash } from './card-text';
import type { Embedder } from './embedder';
import type { VectorRow, VectorStore } from './store';

export interface KnowledgeSyncEntry {
  id: string;
  text: string;
}

export type KnowledgeSyncState = 'warming' | 'running' | 'done' | 'waiting';

export interface KnowledgeSyncStatus {
  total: number;
  embedded: number;
  state: KnowledgeSyncState;
  lastError?: string;
}

export interface SyncTimers {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface KnowledgeSyncOptions {
  entries: readonly KnowledgeSyncEntry[];
  embedder: Embedder;
  store: VectorStore;
  batchSize?: number;
  pauseMs?: number;
  retryMs?: number;
  warm?: boolean;
  timers?: SyncTimers;
}

export interface KnowledgeSync {
  status(): KnowledgeSyncStatus;
  vectors(): ReadonlyMap<string, Float32Array>;
  stop(): void;
  readonly done: Promise<void>;
}

interface PendingEntry {
  id: string;
  text: string;
  hash: string;
}

const WARM_TEXT = 'warm';
const DEFAULT_BATCH_SIZE = 8;
const DEFAULT_PAUSE_MS = 250;
const DEFAULT_RETRY_MS = 300_000;

const SYSTEM_TIMERS: SyncTimers = {
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

function messageOf(error: unknown): string {
  return redactSecrets(error instanceof Error ? error.message : String(error));
}

export function startKnowledgeSync(options: KnowledgeSyncOptions): KnowledgeSync {
  const { embedder, store } = options;
  const model = embedder.model;
  const batchSize = Math.max(1, Math.floor(options.batchSize ?? DEFAULT_BATCH_SIZE));
  const pauseMs = options.pauseMs ?? DEFAULT_PAUSE_MS;
  const retryMs = options.retryMs ?? DEFAULT_RETRY_MS;
  const timers = options.timers ?? SYSTEM_TIMERS;
  const wanted = new Map<string, PendingEntry>();
  for (const entry of options.entries) wanted.set(entry.id, { id: entry.id, text: entry.text, hash: textHash(`${entry.text}\n${model}`) });
  const vectors = new Map<string, Float32Array>();
  let state: KnowledgeSyncState = options.warm === false ? 'running' : 'warming';
  let lastError: string | undefined;
  let warmed = options.warm === false;
  let loaded = false;
  let stopped = false;
  let queue: PendingEntry[] = [];
  let next = 0;
  let handle: unknown;
  let markDone: () => void = () => undefined;
  const done = new Promise<void>((resolve) => {
    markDone = resolve;
  });

  const pause = (ms: number): Promise<void> =>
    new Promise((resolve) => {
      handle = timers.setTimeout(() => {
        handle = undefined;
        resolve();
      }, ms);
    });

  const load = async (): Promise<void> => {
    const stored = await store.rows(model);
    const stale: string[] = [];
    for (const [id, row] of stored) {
      const entry = wanted.get(id);
      if (!entry) stale.push(id);
      else if (row.hash === entry.hash) vectors.set(id, row.vector);
    }
    queue = [...wanted.values()].filter((entry) => !vectors.has(entry.id));
    next = 0;
    if (stale.length > 0) await store.remove(model, stale);
    loaded = true;
  };

  const embedBatch = async (batch: readonly PendingEntry[]): Promise<void> => {
    const result = await embedder.embedDocuments(batch.map((entry) => entry.text));
    if (result.length !== batch.length) throw new Error(`the embedder returned ${result.length} vectors for ${batch.length} texts`);
    const rows: (VectorRow & { vector: Float32Array })[] = batch.map((entry, i) => ({
      id: entry.id,
      hash: entry.hash,
      vector: Float32Array.from(result[i] ?? []),
    }));
    await store.put(model, rows);
    for (const row of rows) vectors.set(row.id, row.vector);
  };

  const work = async (): Promise<void> => {
    state = warmed ? 'running' : 'warming';
    if (!loaded) await load();
    if (stopped) return;
    if (next < queue.length && !warmed) {
      await embedder.embedDocuments([WARM_TEXT]);
      warmed = true;
    }
    state = 'running';
    while (next < queue.length && !stopped) {
      const batch = queue.slice(next, next + batchSize);
      await embedBatch(batch);
      next += batch.length;
      if (next < queue.length && pauseMs > 0 && !stopped) await pause(pauseMs);
    }
  };

  const run = async (): Promise<void> => {
    while (!stopped) {
      try {
        await work();
        if (stopped) return;
        state = 'done';
        lastError = undefined;
        markDone();
        return;
      } catch (error) {
        if (stopped) return;
        state = 'waiting';
        lastError = messageOf(error);
        await pause(retryMs);
      }
    }
  };

  void run();

  return {
    status() {
      const status: KnowledgeSyncStatus = { total: wanted.size, embedded: vectors.size, state };
      if (lastError !== undefined) status.lastError = lastError;
      return status;
    },
    vectors: () => vectors,
    stop() {
      stopped = true;
      if (handle !== undefined) timers.clearTimeout(handle);
      handle = undefined;
    },
    done,
  };
}
