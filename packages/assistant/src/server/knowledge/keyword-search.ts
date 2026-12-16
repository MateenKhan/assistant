import type { KnowledgeEntry } from './entry';
import { pushTopK, type Hit } from './top-k';
import { wordsOf } from './words';

const FIELD_WEIGHTS = { title: 3, keywords: 3, text: 1 } as const;
const BEST_WEIGHT = FIELD_WEIGHTS.title;
const MIN_WORD_LENGTH = 2;

export interface EntryWords {
  title: Set<string>;
  keywords: Set<string>;
  text: Set<string>;
}

export function entryWords(entry: KnowledgeEntry): EntryWords {
  return {
    title: new Set(wordsOf(entry.title)),
    keywords: new Set(wordsOf((entry.keywords ?? []).join(' '))),
    text: new Set(wordsOf(entry.text)),
  };
}

export function keywordScore(queryWords: readonly string[], words: EntryWords): number {
  if (queryWords.length === 0) return 0;
  let total = 0;
  for (const word of queryWords) {
    let best = 0;
    for (const field of Object.keys(FIELD_WEIGHTS) as (keyof EntryWords)[]) {
      if (words[field].has(word)) best = Math.max(best, FIELD_WEIGHTS[field]);
    }
    total += best;
  }
  return total / (queryWords.length * BEST_WEIGHT);
}

export function queryWordsOf(query: string): string[] {
  return [...new Set(wordsOf(query).filter((word) => word.length >= MIN_WORD_LENGTH))];
}

export function rankByKeywords(
  query: string,
  index: readonly EntryWords[],
  topK: number,
  include: (row: number) => boolean = () => true,
): Hit[] {
  const queryWords = queryWordsOf(query);
  const best: Hit[] = [];
  index.forEach((words, row) => {
    if (!include(row)) return;
    const score = keywordScore(queryWords, words);
    if (score > 0) pushTopK(best, topK, row, score);
  });
  return best;
}
