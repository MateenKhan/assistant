import { createWords, type Words } from './create-words';
import type { LanguageFile } from './language-file';

export const NO_LANGUAGES: readonly LanguageFile[] = [];

const made = new WeakMap<readonly LanguageFile[], WeakMap<LanguageFile, Words>>();

export function wordsFor(languages: readonly LanguageFile[], fallback: LanguageFile): Words {
  const kept = made.get(languages) ?? new WeakMap<LanguageFile, Words>();
  made.set(languages, kept);
  const words = kept.get(fallback) ?? createWords(languages, fallback);
  kept.set(fallback, words);
  return words;
}
