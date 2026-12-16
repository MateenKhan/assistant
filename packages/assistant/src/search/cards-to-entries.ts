import type { KnowledgeCard } from '../server/knowledge/card';
import type { SearchEntry } from './search-entry';

export const STEPS_KIND = 'steps';

export function cardsToEntries(cards: readonly KnowledgeCard[], hrefOf: (card: KnowledgeCard) => string, path?: readonly string[]): SearchEntry[] {
  return cards.map((card) => ({
    id: card.id,
    title: card.title,
    kind: STEPS_KIND,
    href: hrefOf(card),
    keywords: card.keywords,
    detail: card.summary,
    ...(path ? { path } : {}),
  }));
}
