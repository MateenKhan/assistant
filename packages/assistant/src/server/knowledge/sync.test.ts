import { describe, expect, it } from 'vitest';

import type { Embedder } from './embedder';
import { createFakeEmbedder } from './fake-embedder';
import { createMemoryVectorStore } from './store';
import type { VectorStore } from './store';
import { startKnowledgeSync } from './sync';
import type { KnowledgeSync, SyncTimers } from './sync';

const WARM_TEXT = 'warm';

interface PendingTimer {
  run: () => void;
  ms: number;
}

function manualTimers() {
  const pending = new Map<number, PendingTimer>();
  let nextHandle = 1;
  const timers: SyncTimers = {
    setTimeout(run, ms) {
      const handle = nextHandle;
      nextHandle += 1;
      pending.set(handle, { run, ms });
      return handle;
    },
    clearTimeout(handle) {
      pending.delete(handle as number);
    },
  };
  const fired: number[] = [];
  const fireNext = (): void => {
    const first = pending.entries().next();
    if (first.done) throw new Error('no timer is waiting');
    const [handle, timer] = first.value;
    pending.delete(handle);
    fired.push(timer.ms);
    timer.run();
  };
  return { timers, pending, fired, fireNext };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

async function runToDone(sync: KnowledgeSync, clock: ReturnType<typeof manualTimers>): Promise<void> {
  for (let i = 0; i < 1000; i += 1) {
    await settle();
    if (sync.status().state === 'done') return;
    clock.fireNext();
  }
  throw new Error('the sync never finished');
}

function makeEntries(count: number): { id: string; text: string }[] {
  return Array.from({ length: count }, (_, i) => ({ id: `entry-${i}`, text: `how to change part ${i} of the cupboard` }));
}

function realCalls(embedder: { calls: string[][] }): string[][] {
  return embedder.calls.filter((call) => !(call.length === 1 && call[0] === WARM_TEXT));
}

function failingOn(embedder: Embedder & { calls: string[][] }, failAt: number[], message: string): Embedder & { calls: string[][] } {
  let count = 0;
  return {
    model: embedder.model,
    calls: embedder.calls,
    async embedDocuments(texts) {
      count += 1;
      if (failAt.includes(count)) {
        embedder.calls.push([...texts]);
        throw new Error(message);
      }
      return embedder.embedDocuments(texts);
    },
    embedQuery: (text) => embedder.embedQuery(text),
  };
}

function countingStore(inner: VectorStore): VectorStore & { puts: number[] } {
  const puts: number[] = [];
  return {
    puts,
    rows: (model) => inner.rows(model),
    async put(model, rows) {
      puts.push(rows.length);
      await inner.put(model, rows);
    },
    remove: (model, ids) => inner.remove(model, ids),
  };
}

describe('keeping knowledge vectors in a store', () => {
  it('embeds every entry on a first run, in batches of 8, storing after each batch', async () => {
    const clock = manualTimers();
    const embedder = createFakeEmbedder({ dimension: 16 });
    const store = countingStore(createMemoryVectorStore());
    const entries = makeEntries(20);
    const sync = startKnowledgeSync({ entries, embedder, store, timers: clock.timers });
    await runToDone(sync, clock);
    await sync.done;
    expect(realCalls(embedder).map((call) => call.length)).toEqual([8, 8, 4]);
    expect(store.puts).toEqual([8, 8, 4]);
    expect(clock.fired).toEqual([250, 250]);
    expect(sync.status()).toEqual({ total: 20, embedded: 20, state: 'done' });
    expect(sync.vectors().size).toBe(20);
    const stored = await store.rows(embedder.model);
    expect(stored.size).toBe(20);
    expect(Array.from(stored.get('entry-3')?.vector ?? [])).toEqual(Array.from(sync.vectors().get('entry-3') ?? []));
  });

  it('embeds only the changed entry on a second run and reuses the rest from the store', async () => {
    const store = createMemoryVectorStore();
    const entries = makeEntries(20);
    const firstClock = manualTimers();
    const first = startKnowledgeSync({ entries, embedder: createFakeEmbedder(), store, timers: firstClock.timers });
    await runToDone(first, firstClock);
    const changed = entries.map((entry) => (entry.id === 'entry-11' ? { ...entry, text: 'paint the doors a new colour' } : entry));
    const clock = manualTimers();
    const embedder = createFakeEmbedder();
    const second = startKnowledgeSync({ entries: changed, embedder, store, timers: clock.timers });
    await runToDone(second, clock);
    expect(realCalls(embedder)).toEqual([['paint the doors a new colour']]);
    expect(second.vectors().size).toBe(20);
    expect(Array.from(second.vectors().get('entry-0') ?? [])).toEqual(Array.from(first.vectors().get('entry-0') ?? []));
    expect(second.status()).toEqual({ total: 20, embedded: 20, state: 'done' });
  });

  it('re-embeds every entry when the model changes', async () => {
    const store = createMemoryVectorStore();
    const entries = makeEntries(5);
    const firstClock = manualTimers();
    await runToDone(startKnowledgeSync({ entries, embedder: createFakeEmbedder({ model: 'one' }), store, timers: firstClock.timers }), firstClock);
    const clock = manualTimers();
    const embedder = createFakeEmbedder({ model: 'two' });
    await runToDone(startKnowledgeSync({ entries, embedder, store, timers: clock.timers }), clock);
    expect(realCalls(embedder).flat()).toHaveLength(5);
  });

  it('removes the stored rows of entries that are gone', async () => {
    const store = createMemoryVectorStore();
    const entries = makeEntries(10);
    const embedder = createFakeEmbedder();
    const firstClock = manualTimers();
    await runToDone(startKnowledgeSync({ entries, embedder, store, timers: firstClock.timers }), firstClock);
    const kept = entries.filter((entry) => entry.id !== 'entry-4');
    const clock = manualTimers();
    const again = createFakeEmbedder();
    const sync = startKnowledgeSync({ entries: kept, embedder: again, store, timers: clock.timers });
    await runToDone(sync, clock);
    const stored = await store.rows(embedder.model);
    expect(stored.has('entry-4')).toBe(false);
    expect(stored.size).toBe(9);
    expect(sync.vectors().has('entry-4')).toBe(false);
    expect(realCalls(again)).toEqual([]);
  });

  it('warms the embedder once before the first real batch', async () => {
    const clock = manualTimers();
    const embedder = createFakeEmbedder();
    const flaky = failingOn(embedder, [3], 'embedding service is not ready');
    const sync = startKnowledgeSync({ entries: makeEntries(20), embedder: flaky, store: createMemoryVectorStore(), timers: clock.timers });
    await runToDone(sync, clock);
    const warmCalls = embedder.calls.filter((call) => call.length === 1 && call[0] === WARM_TEXT);
    expect(warmCalls).toHaveLength(1);
    expect(embedder.calls[0]).toEqual([WARM_TEXT]);
  });

  it('does not warm when asked not to', async () => {
    const clock = manualTimers();
    const embedder = createFakeEmbedder();
    const sync = startKnowledgeSync({ entries: makeEntries(3), embedder, store: createMemoryVectorStore(), warm: false, timers: clock.timers });
    await runToDone(sync, clock);
    expect(embedder.calls).toHaveLength(1);
    expect(embedder.calls[0]).toHaveLength(3);
  });

  it('waits after a failure, shows the message without the key, then carries on to done', async () => {
    const clock = manualTimers();
    const embedder = createFakeEmbedder();
    const keyShaped = ['sk', 'ant', 'abcdefghijklmnopqrstuvwxyz0123'].join('-');
    const flaky = failingOn(embedder, [3], `service said no to ${keyShaped}`);
    const store = createMemoryVectorStore();
    const sync = startKnowledgeSync({ entries: makeEntries(20), embedder: flaky, store, retryMs: 60_000, timers: clock.timers });
    await settle();
    clock.fireNext();
    await settle();
    const waiting = sync.status();
    expect(waiting.state).toBe('waiting');
    expect(waiting.embedded).toBe(8);
    expect(waiting.lastError).toContain('service said no');
    expect(waiting.lastError).not.toContain('abcdefghijklmnopqrstuvwxyz0123');
    expect([...clock.pending.values()].map((timer) => timer.ms)).toEqual([60_000]);
    await runToDone(sync, clock);
    expect(sync.status()).toEqual({ total: 20, embedded: 20, state: 'done' });
    expect(realCalls(embedder).map((call) => call.length)).toEqual([8, 8, 8, 4]);
    expect((await store.rows(embedder.model)).size).toBe(20);
  });

  it('keeps finished batches in the store, so a restart embeds only what is left', async () => {
    const clock = manualTimers();
    const store = createMemoryVectorStore();
    const entries = makeEntries(20);
    const broken = failingOn(createFakeEmbedder(), [4], 'connection reset');
    const sync = startKnowledgeSync({ entries, embedder: broken, store, timers: clock.timers });
    await settle();
    clock.fireNext();
    await settle();
    clock.fireNext();
    await settle();
    expect(sync.status().state).toBe('waiting');
    sync.stop();
    expect(clock.pending.size).toBe(0);
    expect((await store.rows(broken.model)).size).toBe(16);
    const restartClock = manualTimers();
    const embedder = createFakeEmbedder();
    await runToDone(startKnowledgeSync({ entries, embedder, store, timers: restartClock.timers }), restartClock);
    expect(realCalls(embedder).map((call) => call.length)).toEqual([4]);
  });

  it('fills vectors() as each batch lands', async () => {
    const clock = manualTimers();
    const sync = startKnowledgeSync({ entries: makeEntries(20), embedder: createFakeEmbedder(), store: createMemoryVectorStore(), timers: clock.timers });
    const live = sync.vectors();
    await settle();
    expect(live.size).toBe(8);
    expect(sync.status()).toEqual({ total: 20, embedded: 8, state: 'running' });
    clock.fireNext();
    await settle();
    expect(live.size).toBe(16);
    clock.fireNext();
    await settle();
    expect(live.size).toBe(20);
    expect(sync.status().state).toBe('done');
  });

  it('puts reused vectors in the map before any embedding', async () => {
    const store = createMemoryVectorStore();
    const entries = makeEntries(4);
    const firstClock = manualTimers();
    await runToDone(startKnowledgeSync({ entries, embedder: createFakeEmbedder(), store, timers: firstClock.timers }), firstClock);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow = createFakeEmbedder();
    const blocked: Embedder = {
      model: slow.model,
      async embedDocuments(texts) {
        await gate;
        return slow.embedDocuments(texts);
      },
      embedQuery: (text) => slow.embedQuery(text),
    };
    const clock = manualTimers();
    const sync = startKnowledgeSync({ entries: [...entries, { id: 'new', text: 'a new shelf' }], embedder: blocked, store, timers: clock.timers });
    await settle();
    expect(sync.status()).toEqual({ total: 5, embedded: 4, state: 'warming' });
    release();
    await runToDone(sync, clock);
    expect(sync.vectors().size).toBe(5);
  });

  it('stops without leaving a timer behind', async () => {
    const clock = manualTimers();
    const sync = startKnowledgeSync({ entries: makeEntries(20), embedder: createFakeEmbedder(), store: createMemoryVectorStore(), timers: clock.timers });
    await settle();
    expect(clock.pending.size).toBe(1);
    sync.stop();
    expect(clock.pending.size).toBe(0);
    await settle();
    expect(sync.vectors().size).toBe(8);
  });
});
