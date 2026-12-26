import { describe, expect, it } from 'vitest';
import { chatWords } from '../../chat-language/chat-language';
import hindi from '../../chat-language/languages/hi.json';
import type { LanguageFile } from '../../language/language-file';
import { VOICE_LANGUAGES, languageChoices } from './voice-languages';

const HINDI = chatWords([hindi as LanguageFile]);

describe('the languages a person can speak', () => {
  it('each have a name, and the name is never the code', () => {
    expect(VOICE_LANGUAGES).toHaveLength(27);
    expect(VOICE_LANGUAGES.filter(({ tag, name }) => name === tag || name.includes('ai.spoken'))).toEqual([]);
    expect(VOICE_LANGUAGES.find(({ tag }) => tag === 'en-IN')).toEqual({ tag: 'en-IN', name: 'English (India)' });
  });

  it('are named in the language of the chat', () => {
    expect(languageChoices(['', 'ta-IN'], '', HINDI)).toEqual([
      { value: '', label: 'ब्राउज़र की भाषा' },
      { value: 'ta-IN', label: 'தமிழ் (तमिल)' },
    ]);
  });

  it('take a language of the app: its own name when the file has one, or else its code', () => {
    expect(languageChoices(['pa-IN'], 'or-IN', chatWords([{ version: 1, language: 'en', strings: { 'ai.spoken.pa-IN': 'ਪੰਜਾਬੀ (Punjabi)' } }]))).toEqual([
      { value: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)' },
      { value: 'or-IN', label: 'or-IN' },
    ]);
  });
});
