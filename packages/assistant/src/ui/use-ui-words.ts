import type { Words } from '../language/create-words';
import { useLanguages } from '../language/language-context';
import type { LanguageFile } from '../language/language-file';
import { wordsFor } from '../language/words-for';
import english from './languages/en.json';

const UI_ENGLISH = english as LanguageFile;

export function useUiWords(): Words {
  return wordsFor(useLanguages(), UI_ENGLISH);
}
