import type { Words } from '../language/create-words';
import { useLanguages } from '../language/language-context';
import type { LanguageFile } from '../language/language-file';
import { chatWords } from './chat-language';

export function useChatWords(languages?: readonly LanguageFile[]): Words {
  return chatWords(useLanguages(languages));
}
