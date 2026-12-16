import type { ChatErrorCode } from '../../chat-events';
import { SEARCH_KINDS, type SearchKind } from '../../search/search-entry';

export type SearchLabels = {
  list: string;
  count: (shown: number, total: number) => string;
  closeSpelling: (asked: string, used: string) => string;
  nothingFound: (query: string) => string;
  fallbackIntro: string;
  toggle: string;
  hint: string;
};

export type SearchSettings = {
  maxResults: number;
  searchWhen: readonly ChatErrorCode[];
  kinds: Readonly<Record<string, SearchKind>>;
  labels: SearchLabels;
};

export const SEARCH_DEFAULTS: Readonly<SearchSettings> = {
  maxResults: 8,
  searchWhen: ['daily_limit', 'no_credits', 'monthly_cap', 'not_configured', 'offline', 'provider_down'],
  kinds: SEARCH_KINDS,
  labels: {
    list: 'Found in this app',
    count: (shown, total) => (shown === total ? `${total} found` : `${shown} of ${total} found`),
    closeSpelling: (asked, used) => `No exact match for "${asked}", showing "${used}"`,
    nothingFound: (query) => `Nothing in this app matches "${query}". Try another word.`,
    fallbackIntro: 'Meanwhile, here is what this app has for your words:',
    toggle: 'Search this app without AI',
    hint: 'Search this app (no AI)',
  },
};

export type SearchSettingsInput = Partial<Omit<SearchSettings, 'labels'>> & { labels?: Partial<SearchLabels> };

export function resolveSearchSettings(settings: SearchSettingsInput | undefined): SearchSettings {
  if (!settings) return SEARCH_DEFAULTS;
  return { ...SEARCH_DEFAULTS, ...settings, labels: { ...SEARCH_DEFAULTS.labels, ...settings.labels } };
}
