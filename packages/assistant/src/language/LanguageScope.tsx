import type { ReactNode } from 'react';
import { LanguageContext, useLanguages } from './language-context';
import type { LanguageFile } from './language-file';

export type LanguageScopeProps = { languages?: readonly LanguageFile[]; children?: ReactNode };

export function LanguageScope({ languages, children }: LanguageScopeProps) {
  return <LanguageContext.Provider value={useLanguages(languages)}>{children}</LanguageContext.Provider>;
}
