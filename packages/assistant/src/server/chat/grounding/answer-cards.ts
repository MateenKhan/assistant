import type { AnswerCard } from '../../../card-data/answer-card';
import { drawableCards } from '../../../card-data/read-cards';
import type { KnowledgeEntry } from '../../knowledge/entry';

export type AnswerCardsOptions = {
  max?: number;
  of?: (entry: KnowledgeEntry) => AnswerCard | null | undefined;
};

export const ANSWER_CARDS_MAX = 3;

const HOW_TO_CARD = 'how-to';

export function howToCard(entry: KnowledgeEntry): AnswerCard | null {
  const guide = entry.card;
  if (!guide) return null;
  const texts = (steps: readonly { text: string }[]): string[] => steps.map((step) => step.text);
  return {
    id: entry.id,
    kind: HOW_TO_CARD,
    title: guide.title,
    text: guide.summary,
    steps: { desktop: texts(guide.steps.desktop), phone: texts(guide.steps.phone) },
    ...(entry.link === undefined ? {} : { link: entry.link }),
  };
}

export function answerCardsFor(
  options: AnswerCardsOptions | undefined,
  entries: readonly KnowledgeEntry[],
  log: (line: string) => void,
): AnswerCard[] {
  if (!options) return [];
  const { of = (entry: KnowledgeEntry) => entry.answerCard, max = ANSWER_CARDS_MAX } = options;
  const made = entries.flatMap((entry) => {
    try {
      const card = of(entry);
      return card ? [card] : [];
    } catch (error) {
      log(`assistant chat: answerCards failed ${error instanceof Error ? error.name : 'error'}`);
      return [];
    }
  });
  const kept = drawableCards(made);
  if (kept.length < made.length) log(`assistant chat: ${made.length - kept.length} cards left out, checkCards says why`);
  return kept.slice(0, Math.max(0, max));
}
