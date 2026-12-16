import { createHash } from 'node:crypto';

import type { KnowledgeCard } from './card';

export function cardEmbeddingText(card: KnowledgeCard): string {
  const steps = [...card.steps.desktop, ...card.steps.phone].map((step) => step.text);
  return [card.title, card.summary, card.keywords.join(', '), ...steps].join('\n');
}

export function textHash(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}
