import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';
import type { ChatErrorCode } from '../../chat-events';
import { FALLBACK_KIND, SEARCH_KINDS, type SearchKind } from '../../search/search-entry';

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

export const searchLabels = labelsOf<SearchLabels>('search', CHAT_ENGLISH, {
  count: (words, key) => (shown, total) => words.say(shown === total ? `${key}.all` : key, { shown, total }),
  closeSpelling: (words, key) => (asked, used) => words.say(key, { asked, used }),
  nothingFound: (words, key) => (query) => words.say(key, { query }),
});

export function searchKinds(words: Words): Readonly<Record<string, SearchKind>> {
  return Object.fromEntries(Object.entries({ ...SEARCH_KINDS, other: FALLBACK_KIND }).map(([name, kind]) => [name, { ...kind, label: words.say(`kind.${name}`) }]));
}

export const SEARCH_DEFAULTS: Readonly<SearchSettings> = {
  maxResults: 8,
  searchWhen: ['daily_limit', 'no_credits', 'monthly_cap', 'not_configured', 'offline', 'provider_down'],
  kinds: SEARCH_KINDS,
  labels: searchLabels(chatWords()),
};

export type SearchSettingsInput = Partial<Omit<SearchSettings, 'labels'>> & { labels?: Partial<SearchLabels> };

export function resolveSearchSettings(settings: SearchSettingsInput = {}, words: Words = chatWords()): SearchSettings {
  return { ...SEARCH_DEFAULTS, kinds: searchKinds(words), ...settings, labels: { ...searchLabels(words), ...changedOnly(settings.labels ?? {}, SEARCH_DEFAULTS.labels) } };
}
