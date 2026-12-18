import type { KnowledgeVectors } from './build-index';
import type { KnowledgeCard } from './card';
import { MissingKeyError, type Embedder } from './embedder';
import { cardToEntry, type KnowledgeEntry } from './entry';
import { fuseRankings, type FusedHit } from './fusion';
import { entryWords, rankByKeywords } from './keyword-search';
import { KNOWLEDGE_SEARCH_DEFAULTS, type KnowledgeSearchSettings } from './settings';
import { applyFloors, pushTopK, type Hit } from './top-k';
import { cosineToUnit, dotRow, l2Normalise } from './vector-math';

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  card?: KnowledgeCard;
  score: number;
  meaningScore?: number;
  keywordScore?: number;
}

export interface CardMatch extends KnowledgeMatch {
  card: KnowledgeCard;
}

export type KeywordFallbackReason = 'no_key' | 'embed_failed' | 'no_vectors';

export interface KnowledgeSearchResult<M extends KnowledgeMatch = KnowledgeMatch> {
  mode: 'meaning' | 'keyword';
  matches: M[];
  reason?: 'no_match';
  fallback?: KeywordFallbackReason;
  bestMeaning?: number;
  onTopic?: boolean;
}

export interface KnowledgeSearchOptions {
  entries?: readonly KnowledgeEntry[];
  cards?: readonly KnowledgeCard[];
  knowledge?: KnowledgeVectors;
  vectors?: ReadonlyMap<string, ArrayLike<number>>;
  embedder?: Embedder;
  settings?: Partial<KnowledgeSearchSettings>;
}

export interface CardSearchOptions extends KnowledgeSearchOptions {
  cards: readonly KnowledgeCard[];
  entries?: undefined;
}

export type QueryVector = ArrayLike<number> | PromiseLike<ArrayLike<number>>;

export interface KnowledgeQueryInput {
  vector?: QueryVector;
  keywordsOnly?: boolean;
}

export interface KnowledgeSearch<M extends KnowledgeMatch = KnowledgeMatch> {
  search(
    query: string,
    overrides?: Partial<KnowledgeSearchSettings>,
    input?: KnowledgeQueryInput,
  ): Promise<KnowledgeSearchResult<M>>;
}

function queryVectorSource(query: string, given: QueryVector | undefined, embedder: Embedder | undefined) {
  if (given !== undefined) return () => given;
  return embedder ? () => embedder.embedQuery(query) : undefined;
}

type VectorAt = (row: number) => ArrayLike<number> | undefined;

function fileVectors(rows: readonly KnowledgeEntry[], knowledge: KnowledgeVectors | undefined): (Float32Array | undefined)[] {
  if (!knowledge || knowledge.index.dimension === 0) return rows.map(() => undefined);
  const { dimension } = knowledge.index;
  const at = new Map(knowledge.index.cards.map((entry, row) => [entry.id, row]));
  return rows.map((entry) => {
    const row = at.get(entry.id);
    if (row === undefined) return undefined;
    const vector = knowledge.vectors.slice(row * dimension, (row + 1) * dimension);
    return vector.length === dimension ? l2Normalise(vector) : undefined;
  });
}

export function rankByVector(matrix: Float32Array, dimension: number, query: Float32Array, topK: number): Hit[] {
  const rows = dimension === 0 ? 0 : matrix.length / dimension;
  const best: Hit[] = [];
  for (let row = 0; row < rows; row += 1) pushTopK(best, topK, row, dotRow(matrix, row, dimension, query));
  return best;
}

function rankByMeaning(count: number, vectorAt: VectorAt, query: Float32Array, topK: number) {
  const ranked = new Array<boolean>(count).fill(false);
  const hits: Hit[] = [];
  for (let row = 0; row < count; row += 1) {
    const vector = vectorAt(row);
    if (!vector || vector.length !== query.length) continue;
    ranked[row] = true;
    pushTopK(hits, topK, row, cosineToUnit(vector, query));
  }
  return { hits, ranked };
}

function toMatch(entry: KnowledgeEntry, score: number): KnowledgeMatch {
  return entry.card ? { entry, card: entry.card, score } : { entry, score };
}

function toResult(mode: KnowledgeSearchResult['mode'], hits: Hit[], rows: readonly KnowledgeEntry[]): KnowledgeSearchResult {
  const matches = hits.flatMap((hit) => {
    const entry = rows[hit.row];
    return entry ? [toMatch(entry, hit.score)] : [];
  });
  return matches.length > 0 ? { mode, matches } : { mode, matches, reason: 'no_match' };
}

function fusedResult(fused: readonly FusedHit[], rows: readonly KnowledgeEntry[], topK: number, bestMeaning: number): KnowledgeSearchResult {
  const matches = fused.slice(0, Math.max(0, topK)).flatMap((hit) => {
    const entry = rows[hit.row];
    if (!entry) return [];
    const [meaningScore, keywordScore] = hit.parts;
    return [
      {
        ...toMatch(entry, hit.score),
        ...(meaningScore === undefined ? {} : { meaningScore }),
        ...(keywordScore === undefined ? {} : { keywordScore }),
      },
    ];
  });
  return matches.length > 0 ? { mode: 'meaning', matches, bestMeaning } : { mode: 'meaning', matches, reason: 'no_match', bestMeaning };
}

export function createKnowledgeSearch(options: CardSearchOptions): KnowledgeSearch<CardMatch>;
export function createKnowledgeSearch(options: KnowledgeSearchOptions): KnowledgeSearch;
export function createKnowledgeSearch(options: KnowledgeSearchOptions): KnowledgeSearch<CardMatch> | KnowledgeSearch {
  const base = { ...KNOWLEDGE_SEARCH_DEFAULTS, ...options.settings };
  const rows = [...(options.entries ?? []), ...(options.cards ?? []).map(cardToEntry)];
  const fromFile = fileVectors(rows, options.knowledge);
  const keywordIndex = rows.map(entryWords);
  const vectorAt: VectorAt = (row) => {
    const entry = rows[row];
    return (entry && options.vectors?.get(entry.id)) ?? fromFile[row];
  };

  const keywordHits = (query: string, settings: KnowledgeSearchSettings, depth = settings.topK) =>
    applyFloors(rankByKeywords(query, keywordIndex, depth), settings.keywordMinScore, settings.relativeFloor);

  const byKeywords = (query: string, settings: KnowledgeSearchSettings, fallback: KeywordFallbackReason) => ({
    ...toResult('keyword', keywordHits(query, settings), rows),
    fallback,
  });

  const hasVectors = () => rows.some((_, row) => vectorAt(row) !== undefined);

  return {
    async search(query, overrides, input = {}) {
      const settings = { ...base, ...overrides };
      if (input.keywordsOnly) return toResult('keyword', keywordHits(query, settings), rows);
      const source = queryVectorSource(query, input.vector, options.embedder);
      if (!source) return byKeywords(query, settings, 'no_key');
      if (!hasVectors()) return byKeywords(query, settings, 'no_vectors');
      let vector: Float32Array;
      try {
        vector = l2Normalise(Float32Array.from(await source()));
      } catch (error) {
        return byKeywords(query, settings, error instanceof MissingKeyError ? 'no_key' : 'embed_failed');
      }
      const depth = Math.max(settings.topK, settings.fusionDepth);
      const meaning = rankByMeaning(rows.length, vectorAt, vector, depth);
      if (!meaning.ranked.includes(true)) return byKeywords(query, settings, 'embed_failed');
      const byMeaning = applyFloors(meaning.hits, settings.minScore, settings.relativeFloor);
      const byWords = keywordHits(query, settings, depth);
      const fused = fuseRankings(
        [
          { hits: byMeaning, weight: 1 },
          { hits: byWords, weight: settings.keywordWeight },
        ],
        settings.fusionK,
      );
      return fusedResult(fused, rows, settings.topK, meaning.hits[0]?.score ?? 0);
    },
  };
}
