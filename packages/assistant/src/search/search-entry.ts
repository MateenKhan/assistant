import type { IconName } from '../ui/icon-paths';
import { prepareQuery, rankLowered, type Ranked, type SearchOptions } from './rank';

export type SearchEntry = {
  id: string;
  title: string;
  kind: string;
  href: string;
  path?: readonly string[];
  keywords?: readonly string[];
  synonyms?: readonly string[];
  detail?: string;
};

export type SearchKind = { label: string; icon: IconName };

export const SEARCH_KINDS: Readonly<Record<string, SearchKind>> = {
  tool: { label: 'Tool', icon: 'fit' },
  setting: { label: 'Setting', icon: 'settings' },
  steps: { label: 'Steps', icon: 'show-me' },
  word: { label: 'Word', icon: 'info' },
  page: { label: 'Page', icon: 'file' },
};

export const FALLBACK_KIND: SearchKind = { label: 'Item', icon: 'folder' };

export const TITLE_FIELD = 0;

export type SearchIndex = { readonly entries: readonly SearchEntry[]; readonly fields: readonly (readonly string[])[] };

export function fieldsOf(entry: SearchEntry): string[] {
  return [
    entry.title,
    (entry.synonyms ?? []).join(' '),
    (entry.keywords ?? []).join(' '),
    (entry.path ?? []).join(' '),
    entry.detail ?? '',
  ];
}

export function buildSearchIndex(entries: readonly SearchEntry[]): SearchIndex {
  return { entries, fields: entries.map((entry) => fieldsOf(entry).map((field) => field.toLowerCase())) };
}

export type SearchOutcome = {
  results: Ranked<SearchEntry>[];
  total: number;
  closeSpelling: { asked: string; used: string } | null;
};

function closeSpellingOf(index: SearchIndex, top: Ranked<SearchEntry> | undefined, asked: string, position: number): SearchOutcome['closeSpelling'] {
  if (!top || top.tier !== 'fuzzy') return null;
  const fields = index.fields[position]!;
  const used = top.ranges.map((range) => fields[range.field]!.slice(range.start, range.end)).join(' ');
  return used === asked ? null : { asked, used };
}

export function searchEntries(index: SearchIndex, query: string, limit: number, options: SearchOptions = {}): SearchOutcome {
  const prepared = prepareQuery(query, options);
  if (!prepared.text) return { results: [], total: 0, closeSpelling: null };
  const ranked: Array<Ranked<SearchEntry> & { position: number }> = [];
  for (let position = 0; position < index.entries.length; position += 1) {
    const hit = rankLowered(index.fields[position]!, prepared);
    if (hit) ranked.push({ item: index.entries[position]!, position, ...hit });
  }
  ranked.sort((a, b) => b.score - a.score || a.position - b.position);
  const shown = ranked.slice(0, Math.max(0, limit));
  return {
    results: shown.map(({ item, tier, score, ranges }) => ({ item, tier, score, ranges })),
    total: ranked.length,
    closeSpelling: closeSpellingOf(index, ranked[0], prepared.text, ranked[0]?.position ?? 0),
  };
}

export function kindOf(kinds: Readonly<Record<string, SearchKind>>, kind: string): SearchKind {
  return kinds[kind] ?? kinds.other ?? FALLBACK_KIND;
}
