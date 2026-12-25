import { createWords, type Words } from '../language/create-words';
import type { LanguageFile } from '../language/language-file';
import english from './languages/en.json';

export const CARDS_ENGLISH: LanguageFile = english as LanguageFile;

export function cardWords(languages: readonly LanguageFile[] = []): Words {
  return createWords(languages, CARDS_ENGLISH);
}
