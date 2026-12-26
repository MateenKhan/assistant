import { chatWords } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';

export type VoiceLanguage = { readonly tag: string; readonly name: string };

const TAGS: readonly string[] = [
  'en-IN', 'en-GB', 'en-US', 'en-AU', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'ta-IN', 'te-IN', 'ur-IN',
  'ar-SA', 'de-DE', 'es-ES', 'es-MX', 'fr-FR', 'id-ID', 'it-IT', 'ja-JP', 'ko-KR', 'pt-BR', 'ru-RU', 'tr-TR', 'vi-VN',
  'zh-CN',
];

export function languageLabel(code: string, words: Words = chatWords()): string {
  if (code === '') return words.say('ai.browser-language');
  const key = `ai.spoken.${code}`;
  const name = words.say(key);
  return name === key ? code : name;
}

export const VOICE_LANGUAGES: readonly VoiceLanguage[] = TAGS.map((tag) => ({ tag, name: languageLabel(tag) }));

export function languageChoices(offered: readonly string[], chosen: string, words: Words = chatWords()): { value: string; label: string }[] {
  const codes = offered.includes(chosen) ? offered : [...offered, chosen];
  return codes.map((code) => ({ value: code, label: languageLabel(code, words) }));
}
