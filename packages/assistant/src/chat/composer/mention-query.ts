import type { MentionItem } from './composer-settings';

export type MentionQuery = { query: string; start: number };

const AT_CARET = /(?:^|\s)@([^\s@]*)$/;

export function mentionAt(value: string, caret: number): MentionQuery | null {
  const before = value.slice(0, caret);
  const match = AT_CARET.exec(before);
  if (!match) return null;
  const query = match[1] ?? '';
  return { query, start: caret - query.length - 1 };
}

export function searchMentions(items: readonly MentionItem[], query: string, limit: number): MentionItem[] {
  const needle = query.toLowerCase();
  const starts: MentionItem[] = [];
  const contains: MentionItem[] = [];
  for (const item of items) {
    const name = item.name.toLowerCase();
    if (name.startsWith(needle)) starts.push(item);
    else if (name.includes(needle)) contains.push(item);
  }
  return [...starts, ...contains].slice(0, limit);
}
