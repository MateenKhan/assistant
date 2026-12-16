import type { KnowledgeCard } from './card';
import { pushTopK, type Hit } from './top-k';
import { wordsOf } from './words';

const FIELD_WEIGHTS = { title: 3, keywords: 3, steps: 1 } as const;
const BEST_WEIGHT = FIELD_WEIGHTS.title;
const MIN_WORD_LENGTH = 2;

interface CardWords {
  title: Set<string>;
  keywords: Set<string>;
  steps: Set<string>;
}

export function cardWords(card: KnowledgeCard): CardWords {
  const steps = [...card.steps.desktop, ...card.steps.phone].map((step) => step.text).join(' ');
  return {
    title: new Set(wordsOf(card.title)),
    keywords: new Set(wordsOf(card.keywords.join(' '))),
    steps: new Set(wordsOf(steps)),
  };
}

export function keywordScore(queryWords: readonly string[], words: CardWords): number {
  if (queryWords.length === 0) return 0;
  let total = 0;
  for (const word of queryWords) {
    let best = 0;
    for (const field of Object.keys(FIELD_WEIGHTS) as (keyof CardWords)[]) {
      if (words[field].has(word)) best = Math.max(best, FIELD_WEIGHTS[field]);
    }
    total += best;
  }
  return total / (queryWords.length * BEST_WEIGHT);
}

export function queryWordsOf(query: string): string[] {
  return [...new Set(wordsOf(query).filter((word) => word.length >= MIN_WORD_LENGTH))];
}

export function rankByKeywords(query: string, index: readonly CardWords[], topK: number): Hit[] {
  const queryWords = queryWordsOf(query);
  const best: Hit[] = [];
  index.forEach((words, row) => {
    const score = keywordScore(queryWords, words);
    if (score > 0) pushTopK(best, topK, row, score);
  });
  return best;
}
