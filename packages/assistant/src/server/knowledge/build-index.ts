import type { KnowledgeCard } from './card';
import { cardEmbeddingText, textHash } from './card-text';
import type { Embedder } from './embedder';
import { l2Normalise } from './vector-math';

export interface KnowledgeIndexEntry {
  id: string;
  hash: string;
}

export interface KnowledgeIndex {
  version: 1;
  model: string;
  dimension: number;
  cards: KnowledgeIndexEntry[];
}

export interface KnowledgeVectors {
  index: KnowledgeIndex;
  vectors: Float32Array;
}

export interface BuiltKnowledge extends KnowledgeVectors {
  embedded: number;
  reused: number;
}

function previousRows(previous: KnowledgeVectors | undefined, model: string): Map<string, Float32Array> {
  const rows = new Map<string, Float32Array>();
  if (!previous || previous.index.model !== model) return rows;
  const { dimension, cards } = previous.index;
  cards.forEach((entry, row) => {
    const vector = previous.vectors.subarray(row * dimension, (row + 1) * dimension);
    if (vector.length === dimension) rows.set(`${entry.id}\u0000${entry.hash}`, vector);
  });
  return rows;
}

export async function buildKnowledgeIndex(
  cards: readonly KnowledgeCard[],
  embedder: Embedder,
  previous?: KnowledgeVectors,
): Promise<BuiltKnowledge> {
  const entries = cards.map((card) => {
    const text = cardEmbeddingText(card);
    return { id: card.id, hash: textHash(text), text };
  });
  const known = previousRows(previous, embedder.model);
  const rows: (Float32Array | undefined)[] = entries.map((entry) => known.get(`${entry.id}\u0000${entry.hash}`));
  const missing = entries.map((_, row) => row).filter((row) => rows[row] === undefined);
  const fresh = missing.length === 0 ? [] : await embedder.embedDocuments(missing.map((row) => entries[row]?.text ?? ''));
  if (fresh.length !== missing.length) throw new Error(`embedder returned ${fresh.length} vectors for ${missing.length} cards`);
  missing.forEach((row, at) => {
    rows[row] = l2Normalise(Float32Array.from(fresh[at] ?? []));
  });
  const dimension = rows[0]?.length ?? previous?.index.dimension ?? 0;
  const vectors = new Float32Array(entries.length * dimension);
  rows.forEach((row, at) => {
    if (!row || row.length !== dimension) {
      throw new Error(`card "${entries[at]?.id}" has a vector of ${row?.length ?? 0} numbers, expected ${dimension}`);
    }
    vectors.set(row, at * dimension);
  });
  return {
    index: { version: 1, model: embedder.model, dimension, cards: entries.map(({ id, hash }) => ({ id, hash })) },
    vectors,
    embedded: missing.length,
    reused: entries.length - missing.length,
  };
}
