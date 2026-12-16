import { SOUND_KINDS, soundListOf, type SoundItem, type SoundKind } from './sound-list';

export const SOUND_PAGE_SIZE = 16;
export const SOUND_INDEX_FILE = 'sounds-index.json';
export const SOUND_SEARCH_FILE = 'search.json';

export type SoundKindPage = { readonly kind: SoundKind; readonly count: number; readonly items: readonly SoundItem[] };

const KIND_NAMES = new Map<string, string>(SOUND_KINDS.map((row) => [row.kind, row.name]));
const WORD_SPLIT = /[^a-z0-9]+/;

type Raw = Record<string, unknown>;

export const soundKindFile = (kind: SoundKind): string => `kinds/${kind}.json`;

export const soundKindName = (kind: SoundKind): string => KIND_NAMES.get(kind) ?? kind;

export function byRank(items: readonly SoundItem[]): SoundItem[] {
  return [...items].sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
}

function kindPageOf(raw: Raw): SoundKindPage | null {
  const { kind, count } = raw;
  if (typeof kind !== 'string' || !KIND_NAMES.has(kind)) return null;
  const items = soundListOf({ items: raw.items })?.filter((item) => item.kind === kind);
  if (!items) return null;
  const counted = typeof count === 'number' && Number.isInteger(count) && count >= items.length ? count : items.length;
  return { kind: kind as SoundKind, count: counted, items: byRank(items) };
}

export function soundIndexOf(value: unknown): SoundKindPage[] | null {
  if (!value || typeof value !== 'object') return null;
  const kinds = (value as Raw).kinds;
  if (!Array.isArray(kinds)) return null;
  const pages: SoundKindPage[] = [];
  for (const each of kinds) {
    const page = each && typeof each === 'object' ? kindPageOf(each as Raw) : null;
    if (page && page.count > 0 && !pages.some((known) => known.kind === page.kind)) pages.push(page);
  }
  return pages;
}

export function kindListOf(value: unknown, kind: SoundKind): SoundItem[] | null {
  const items = soundListOf(value);
  return items ? byRank(items.filter((item) => item.kind === kind)) : null;
}

export function orderedKinds<T extends { readonly kind: string }>(kinds: readonly T[], leading: readonly string[]): T[] {
  const place = (kind: string) => {
    const at = leading.indexOf(kind);
    return at < 0 ? leading.length : at;
  };
  return kinds.map((row, at) => ({ row, at })).sort((a, b) => place(a.row.kind) - place(b.row.kind) || a.at - b.at).map(({ row }) => row);
}

export function shownCount(pages: number, available: number): number {
  return Math.min(available, Math.max(1, pages) * SOUND_PAGE_SIZE);
}

export function needsMore(shown: number, count: number): boolean {
  return shown < count;
}

export function searchWords(text: string): string[] {
  return text.toLowerCase().split(WORD_SPLIT).filter((word) => word.length > 0);
}

function matchesAll(query: readonly string[], words: readonly string[]): boolean {
  return query.every((wanted) => words.some((word) => word.startsWith(wanted)));
}

export function searchSounds(items: readonly SoundItem[], text: string, kindOrder: readonly string[]): SoundItem[] {
  const query = searchWords(text);
  if (query.length === 0) return [];
  const kindPlace = (kind: string) => {
    const at = kindOrder.indexOf(kind);
    return at < 0 ? kindOrder.length : at;
  };
  return items
    .map((item) => {
      const titleWords = searchWords(item.title);
      const inTitle = matchesAll(query, titleWords);
      const anywhere = inTitle || matchesAll(query, [...titleWords, ...item.tags.flatMap(searchWords)]);
      return { item, inTitle, anywhere };
    })
    .filter((found) => found.anywhere)
    .sort((a, b) => Number(b.inTitle) - Number(a.inTitle) || kindPlace(a.item.kind) - kindPlace(b.item.kind) || a.item.rank - b.item.rank || a.item.title.localeCompare(b.item.title))
    .map((found) => found.item);
}
