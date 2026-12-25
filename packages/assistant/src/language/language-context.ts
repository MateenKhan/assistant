import { createContext, useContext, useRef } from 'react';
import { directionOf } from './create-words';
import type { LanguageFile, TextDirection } from './language-file';
import { NO_LANGUAGES } from './words-for';

export const LanguageContext = createContext<readonly LanguageFile[]>(NO_LANGUAGES);

const sameFiles = (one: readonly LanguageFile[], other: readonly LanguageFile[]): boolean =>
  one === other || (one.length === other.length && one.every((file, index) => file === other[index]));

export function useLanguages(given?: readonly LanguageFile[]): readonly LanguageFile[] {
  const around = useContext(LanguageContext);
  const wanted = given ?? around;
  const kept = useRef(wanted);
  if (!sameFiles(kept.current, wanted)) kept.current = wanted;
  return kept.current;
}

export type LanguageMarks = { readonly lang?: string; readonly dir?: TextDirection };

export function languageMarks(languages: readonly LanguageFile[]): LanguageMarks {
  const first = languages[0];
  return first ? { lang: first.language, dir: directionOf(first) } : {};
}
