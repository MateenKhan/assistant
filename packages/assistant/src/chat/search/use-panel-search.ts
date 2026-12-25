import { useMemo, useState } from 'react';
import type { ChatErrorCode } from '../../chat-events';
import { buildSearchIndex, type SearchEntry, type SearchIndex } from '../../search/search-entry';
import type { Words } from '../../language/create-words';
import type { OpenEntry } from './SearchResults';
import { resolveSearchSettings, type SearchSettings, type SearchSettingsInput } from './search-settings';

export type PanelSearch = { entries: readonly SearchEntry[]; onOpen?: OpenEntry; settings?: SearchSettingsInput };

export type PanelSearchState = {
  index: SearchIndex;
  settings: SearchSettings;
  on: boolean;
  toggle: () => void;
  query: string | null;
  ask: (text: string) => void;
  forget: () => void;
  fallbackFor: (code: ChatErrorCode | undefined, words: string | undefined) => string | null;
};

const NO_ENTRIES: readonly SearchEntry[] = [];

export function usePanelSearch(search: PanelSearch | undefined, words: Words): PanelSearchState | null {
  const entries = search?.entries ?? NO_ENTRIES;
  const index = useMemo(() => buildSearchIndex(entries), [entries]);
  const settings = useMemo(() => resolveSearchSettings(search?.settings, words), [search?.settings, words]);
  const [on, setOn] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  if (!search) return null;
  return {
    index,
    settings,
    on,
    toggle: () => setOn((value) => !value),
    query,
    ask: setQuery,
    forget: () => setQuery(null),
    fallbackFor: (code, words) => (code && words?.trim() && settings.searchWhen.includes(code) ? words : null),
  };
}
