import type { KnowledgeVectors } from './build-index';
import type { KnowledgeCard } from './card';
import { MissingKeyError, type Embedder } from './embedder';
import { cardWords, rankByKeywords } from './keyword-search';
import { KNOWLEDGE_SEARCH_DEFAULTS, type KnowledgeSearchSettings } from './settings';
import { applyFloors, pushTopK, type Hit } from './top-k';
import { dotRow, l2Normalise, normaliseRows } from './vector-math';

export interface KnowledgeMatch {
  card: KnowledgeCard;
  score: number;
}

export type KeywordFallbackReason = 'no_key' | 'embed_failed' | 'no_vectors';

export interface KnowledgeSearchResult {
  mode: 'meaning' | 'keyword';
  matches: KnowledgeMatch[];
  reason?: 'no_match';
  fallback?: KeywordFallbackReason;
}

export interface KnowledgeSearchOptions {
  cards: readonly KnowledgeCard[];
  knowledge?: KnowledgeVectors;
  embedder?: Embedder;
  settings?: Partial<KnowledgeSearchSettings>;
}

export interface KnowledgeSearch {
  search(query: string, overrides?: Partial<KnowledgeSearchSettings>): Promise<KnowledgeSearchResult>;
}

interface Matrix {
  rows: KnowledgeCard[];
  values: Float32Array;
  dimension: number;
}

function loadMatrix(cards: readonly KnowledgeCard[], knowledge: KnowledgeVectors | undefined): Matrix | undefined {
  if (!knowledge || knowledge.index.dimension === 0) return undefined;
  const byId = new Map(cards.map((card) => [card.id, card]));
  const { dimension } = knowledge.index;
  const kept = knowledge.index.cards
    .map((entry, row) => ({ card: byId.get(entry.id), row }))
    .filter((item): item is { card: KnowledgeCard; row: number } => item.card !== undefined);
  const values = new Float32Array(kept.length * dimension);
  kept.forEach(({ row }, at) => values.set(knowledge.vectors.subarray(row * dimension, (row + 1) * dimension), at * dimension));
  return { rows: kept.map(({ card }) => card), values: normaliseRows(values, dimension), dimension };
}

export function rankByVector(matrix: Float32Array, dimension: number, query: Float32Array, topK: number): Hit[] {
  const rows = dimension === 0 ? 0 : matrix.length / dimension;
  const best: Hit[] = [];
  for (let row = 0; row < rows; row += 1) pushTopK(best, topK, row, dotRow(matrix, row, dimension, query));
  return best;
}

function toResult(mode: KnowledgeSearchResult['mode'], hits: Hit[], rows: readonly KnowledgeCard[]): KnowledgeSearchResult {
  const matches = hits.flatMap((hit) => {
    const card = rows[hit.row];
    return card ? [{ card, score: hit.score }] : [];
  });
  return matches.length > 0 ? { mode, matches } : { mode, matches, reason: 'no_match' };
}

export function createKnowledgeSearch(options: KnowledgeSearchOptions): KnowledgeSearch {
  const base = { ...KNOWLEDGE_SEARCH_DEFAULTS, ...options.settings };
  const cards = [...options.cards];
  const matrix = loadMatrix(cards, options.knowledge);
  const keywordIndex = cards.map(cardWords);

  const byKeywords = (query: string, settings: KnowledgeSearchSettings, fallback: KeywordFallbackReason) => {
    const hits = applyFloors(rankByKeywords(query, keywordIndex, settings.topK), settings.keywordMinScore, settings.relativeFloor);
    return { ...toResult('keyword', hits, cards), fallback };
  };

  return {
    async search(query, overrides) {
      const settings = { ...base, ...overrides };
      if (!options.embedder) return byKeywords(query, settings, 'no_key');
      if (!matrix) return byKeywords(query, settings, 'no_vectors');
      let vector: Float32Array;
      try {
        vector = l2Normalise(Float32Array.from(await options.embedder.embedQuery(query)));
      } catch (error) {
        return byKeywords(query, settings, error instanceof MissingKeyError ? 'no_key' : 'embed_failed');
      }
      if (vector.length !== matrix.dimension) return byKeywords(query, settings, 'embed_failed');
      const hits = rankByVector(matrix.values, matrix.dimension, vector, settings.topK);
      return toResult('meaning', applyFloors(hits, settings.minScore, settings.relativeFloor), matrix.rows);
    },
  };
}
