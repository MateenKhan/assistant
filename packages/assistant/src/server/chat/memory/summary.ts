import type { KnowledgeEntry } from '../../knowledge/entry';
import { cutText, type MemorySettings } from './memory-settings';

export type SummaryOf = (source: KnowledgeEntry, settings: MemorySettings) => string;

const WORD = /[\p{L}\p{N}]{3,}/gu;
const SENTENCE_END = /(?<=[.!?。])\s+/u;

function wordsOf(text: string): Set<string> {
  return new Set((text.toLowerCase().match(WORD) ?? []).map((word) => word.replace(/s$/, '')));
}

export function summaryOf(source: KnowledgeEntry, settings: MemorySettings): string {
  const given = (source as { summary?: unknown }).summary;
  if (typeof given === 'string' && given.trim() !== '') return cutText(given, settings.pageSummaryChars);
  const lead = source.card?.summary ?? source.text.split(SENTENCE_END)[0] ?? '';
  return cutText(lead, settings.pageSummaryChars);
}

function partsOf(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  return lines.length > 1 ? lines : text.split(SENTENCE_END).filter((part) => part.trim() !== '');
}

export function cutToQuestion(text: string, question: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const parts = partsOf(text);
  const asked = wordsOf(question);
  const scored = parts.map((part, index) => {
    let shared = 0;
    for (const word of wordsOf(part)) if (asked.has(word)) shared += 1;
    return { index, part, shared };
  });
  const order = [...scored].sort((a, b) => Number(b.index === 0) - Number(a.index === 0) || b.shared - a.shared || a.index - b.index);
  const kept = new Set<number>();
  let used = 0;
  for (const row of order) {
    if (used + row.part.length + 1 > maxChars) continue;
    kept.add(row.index);
    used += row.part.length + 1;
  }
  if (kept.size === 0) return cutText(text, maxChars);
  return scored
    .filter((row) => kept.has(row.index))
    .map((row) => row.part)
    .join('\n');
}
