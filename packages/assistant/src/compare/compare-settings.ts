import type { Words } from '../language/create-words';
import { labelsOf } from '../language/labels-of';
import type { LanguageFile } from '../language/language-file';
import { NO_LANGUAGES, wordsFor } from '../language/words-for';
import english from './languages/en.json';

export type CompareSettings = {
  combine: boolean;
  target: string;
  labels: CompareLabels;
};

export type CompareLabels = {
  view: string;
  input: string;
  send: string;
  stop: string;
  makeLeader: string;
  isLeader: string;
  combine: string;
  useAnswer: string;
  target: string;
  allModels: string;
  combinedBy: string;
  credits: string;
  status: Readonly<Record<string, string>>;
};

export const ALL_MODELS = 'all';

const STATUSES = ['waiting', 'writing', 'refused', 'failed', 'daily_limit', 'monthly_cap', 'no_credits', 'limits_unavailable'];

const COMPARE_ENGLISH = english as LanguageFile;

export const compareLabels = labelsOf<CompareLabels>('compare', COMPARE_ENGLISH, {
  status: (words, key) => ({ ...Object.fromEntries(STATUSES.map((name) => [name, words.say(`${key}.${name}`)])), done: '' }),
});

export function compareWords(languages: readonly LanguageFile[] = NO_LANGUAGES): Words {
  return wordsFor(languages, COMPARE_ENGLISH);
}

export const DEFAULT_COMPARE_LABELS: CompareLabels = compareLabels(compareWords());

export const DEFAULT_COMPARE_SETTINGS: CompareSettings = {
  combine: true,
  target: ALL_MODELS,
  labels: DEFAULT_COMPARE_LABELS,
};
