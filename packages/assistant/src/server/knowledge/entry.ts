import type { AnswerCard } from '../../card-data/answer-card';
import { checkCards } from '../../card-data/read-cards';
import { validateCards, type CardProblem, type KnowledgeCard } from './card';
import { cardEmbeddingText } from './card-text';

export interface KnowledgeEntry {
  id: string;
  kind: string;
  title: string;
  text: string;
  link?: string;
  keywords?: string[];
  card?: KnowledgeCard;
  answerCard?: AnswerCard;
}

export type EntryProblem = CardProblem;

export const HOW_TO_KIND = 'how-to';

const REQUIRED_TEXT_FIELDS = ['kind', 'title', 'text'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}

export function cardToEntry(card: KnowledgeCard): KnowledgeEntry {
  return { id: card.id, kind: HOW_TO_KIND, title: card.title, text: cardEmbeddingText(card), keywords: [...card.keywords], card };
}

function fieldProblems(id: string, entry: Record<string, unknown>): EntryProblem[] {
  const problems: EntryProblem[] = [];
  for (const field of REQUIRED_TEXT_FIELDS) {
    if (!isText(entry[field])) problems.push({ id, field, message: 'must be a non-empty string' });
  }
  if (entry.link !== undefined && !isText(entry.link)) problems.push({ id, field: 'link', message: 'must be a non-empty string when given' });
  if (entry.keywords !== undefined && !isTextList(entry.keywords)) {
    problems.push({ id, field: 'keywords', message: 'must be a list of non-empty strings when given' });
  }
  return problems;
}

function entryProblems(value: unknown, position: number): EntryProblem[] {
  if (!isRecord(value)) return [{ id: `#${position}`, field: 'entry', message: 'must be an object' }];
  if (!isText(value.id)) return [{ id: `#${position}`, field: 'id', message: 'must be a non-empty string' }];
  return fieldProblems(value.id, value);
}

function duplicateProblems(entries: readonly Record<string, unknown>[]): EntryProblem[] {
  const seen = new Set<string>();
  const problems: EntryProblem[] = [];
  for (const entry of entries) {
    const id = String(entry.id);
    if (seen.has(id)) problems.push({ id, field: 'id', message: 'is used by more than one entry' });
    seen.add(id);
  }
  return problems;
}

function attachedCardProblems(entries: readonly Record<string, unknown>[]): EntryProblem[] {
  const carded = entries.filter((entry) => entry.card !== undefined);
  if (carded.length === 0) return [];
  const { problems } = validateCards(carded.map((entry) => entry.card));
  return problems.map((problem) => {
    const position = problem.id.startsWith('#') ? Number(problem.id.slice(1)) : -1;
    const owner =
      position >= 0 ? carded[position] : carded.find((entry) => isRecord(entry.card) && entry.card.id === problem.id);
    return { id: String(owner?.id ?? problem.id), field: `card.${problem.field}`, message: problem.message };
  });
}

function answerCardProblems(entries: readonly Record<string, unknown>[]): EntryProblem[] {
  return entries
    .filter((entry) => entry.answerCard !== undefined)
    .flatMap((entry) => checkCards([entry.answerCard]).map(({ problem }) => ({ id: String(entry.id), field: 'answerCard', message: problem })));
}

export function validateEntries(value: unknown): { entries: KnowledgeEntry[]; problems: EntryProblem[] } {
  if (!Array.isArray(value)) {
    return { entries: [], problems: [{ id: '(file)', field: 'entries', message: 'must be a list of entries' }] };
  }
  const problems = value.flatMap((entry, position) => entryProblems(entry, position));
  const shaped = value.filter((entry): entry is Record<string, unknown> => isRecord(entry) && isText(entry.id));
  problems.push(...duplicateProblems(shaped), ...attachedCardProblems(shaped), ...answerCardProblems(shaped));
  return { entries: problems.length === 0 ? (value as KnowledgeEntry[]) : [], problems };
}
