import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildKnowledgeIndex } from './build-index';
import { createFakeEmbedder } from './fake-embedder';
import { KNOWLEDGE_FILE_NAMES, readKnowledgeFiles, writeKnowledgeFiles } from './index-files';
import { TEST_CARDS } from './test-cards';
import { bytesToVectors, vectorsToBytes } from './vector-math';

const made: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'knowledge-'));
  made.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('building the knowledge index', () => {
  it('embeds only the cards whose text changed', async () => {
    const embedder = createFakeEmbedder();
    const first = await buildKnowledgeIndex(TEST_CARDS, embedder);
    expect(first.embedded).toBe(3);
    const edited = TEST_CARDS.map((card) => (card.id === 'change-colour' ? { ...card, summary: 'Pick a new door finish' } : card));
    const second = await buildKnowledgeIndex(edited, embedder, first);
    expect(second.embedded).toBe(1);
    expect(second.reused).toBe(2);
    expect(embedder.calls).toHaveLength(2);
    expect(embedder.calls[1]).toHaveLength(1);
    expect(embedder.calls[1]?.[0]).toContain('Pick a new door finish');
    const third = await buildKnowledgeIndex(edited, embedder, second);
    expect(third.embedded).toBe(0);
    expect(embedder.calls).toHaveLength(2);
    expect(Array.from(third.vectors)).toEqual(Array.from(second.vectors));
  });

  it('re-embeds every card when the model changes', async () => {
    const first = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder({ model: 'one' }));
    const second = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder({ model: 'two' }), first);
    expect(second.embedded).toBe(3);
  });

  it('writes little-endian float32 vectors and reads back the same numbers', async () => {
    const dir = await tempDir();
    const built = await buildKnowledgeIndex(TEST_CARDS, createFakeEmbedder({ dimension: 32 }));
    await writeKnowledgeFiles(dir, built);
    const bytes = await readFile(join(dir, KNOWLEDGE_FILE_NAMES.vectors));
    expect(bytes.byteLength).toBe(3 * 32 * 4);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getFloat32(4, true)).toBe(built.vectors[1]);
    const loaded = await readKnowledgeFiles(dir);
    expect(loaded?.index).toEqual(built.index);
    expect(Array.from(loaded?.vectors ?? [])).toEqual(Array.from(built.vectors));
  });

  it('round-trips awkward floats through the byte encoding', () => {
    const values = Float32Array.from([0, -0.5, 1e-30, 3.4e38, -1.25, Math.PI]);
    expect(Array.from(bytesToVectors(vectorsToBytes(values)))).toEqual(Array.from(values));
  });
});
