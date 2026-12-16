import { describe, expect, it } from 'vitest';

import { createMemoryVectorStore } from './store';

describe('the in-memory vector store', () => {
  it('keeps rows per model, replaces by id and removes by id', async () => {
    const store = createMemoryVectorStore();
    await store.put('one', [
      { id: 'a', hash: 'h1', vector: [1, 2] },
      { id: 'b', hash: 'h2', vector: [3, 4] },
    ]);
    await store.put('two', [{ id: 'a', hash: 'h9', vector: [9] }]);
    await store.put('one', [{ id: 'a', hash: 'h3', vector: [5, 6] }]);
    await store.remove('one', ['b', 'missing']);
    const one = await store.rows('one');
    expect([...one.keys()]).toEqual(['a']);
    expect(one.get('a')?.hash).toBe('h3');
    expect(Array.from(one.get('a')?.vector ?? [])).toEqual([5, 6]);
    expect((await store.rows('two')).get('a')?.hash).toBe('h9');
    expect((await store.rows('three')).size).toBe(0);
  });

  it('hands out copies, so changing a read row leaves the store alone', async () => {
    const store = createMemoryVectorStore();
    const source = [1, 2];
    await store.put('m', [{ id: 'a', hash: 'h', vector: source }]);
    source[0] = 99;
    const first = await store.rows('m');
    first.get('a')?.vector.fill(0);
    first.delete('a');
    expect(Array.from((await store.rows('m')).get('a')?.vector ?? [])).toEqual([1, 2]);
  });
});
