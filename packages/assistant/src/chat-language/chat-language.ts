import type { Words } from '../language/create-words';
import type { LanguageFile } from '../language/language-file';
import { NO_LANGUAGES, wordsFor } from '../language/words-for';
import english from './languages/en.json';

export const CHAT_ENGLISH: LanguageFile = english as LanguageFile;

export function chatWords(languages: readonly LanguageFile[] = NO_LANGUAGES): Words {
  return wordsFor(languages, CHAT_ENGLISH);
}
