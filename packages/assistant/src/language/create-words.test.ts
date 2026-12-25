import { describe, expect, it } from 'vitest';
import { createWords, directionOf } from './create-words';
import type { LanguageFile } from './language-file';

const ENGLISH: LanguageFile = {
  version: 1,
  language: 'en',
  strings: { hello: 'Hello {name}', 'items.zero': 'Nothing', 'items.one': '{count} item', 'items.other': '{count} items', only: 'Only here' },
};

const HINDI: LanguageFile = { version: 1, language: 'hi', strings: { hello: 'नमस्ते {name}', 'items.other': '{count} चीज़ें' } };

const INDIAN: LanguageFile = { version: 1, language: 'en-IN', strings: { 'items.other': '{count} pieces' } };

describe('createWords', () => {
  it('says a text in the first language that has it, and falls back for the rest', () => {
    const words = createWords([HINDI], ENGLISH);
    expect(words.say('hello', { name: 'Asha' })).toBe('नमस्ते Asha');
    expect(words.say('only')).toBe('Only here');
    expect(words.language).toBe('hi');
  });

  it('picks the plural form of the language the text is in, and writes numbers its way', () => {
    const english = createWords([], ENGLISH);
    expect([0, 1, 2].map((count) => english.count('items', count))).toEqual(['Nothing', '1 item', '2 items']);
    expect(createWords([HINDI], ENGLISH).count('items', 1)).toBe('1 चीज़ें');
    expect(createWords([INDIAN], ENGLISH).count('items', 125000)).toBe('1,25,000 pieces');
  });

  it('takes plain text as it is and a key from the files, and shows a missing key instead of nothing', () => {
    const words = createWords([], ENGLISH);
    expect(words.text('Plain {name}')).toBe('Plain {name}');
    expect(words.text({ key: 'hello', values: { name: 'Ravi' } })).toBe('Hello Ravi');
    expect(words.text({ key: 'not-there' })).toBe('not-there');
  });

  it('keeps a place with no value and never reads one from the prototype', () => {
    const words = createWords([], { ...ENGLISH, strings: { odd: '{constructor} {name}' } });
    expect(words.say('odd')).toBe('{constructor} {name}');
    expect(words.say('constructor')).toBe('constructor');
  });

  it('knows which languages run from right to left, unless the file says otherwise', () => {
    expect(directionOf({ language: 'ur' })).toBe('rtl');
    expect(directionOf({ language: 'ur-Latn' })).toBe('ltr');
    expect(directionOf({ language: 'ur-IN-u-nu-latn' })).toBe('rtl');
    expect(directionOf({ language: 'ar-EG' })).toBe('rtl');
    expect(directionOf({ language: 'hi' })).toBe('ltr');
    expect(directionOf({ language: 'ur', direction: 'ltr' })).toBe('ltr');
  });

  it('does not break on a language name the browser refuses', () => {
    expect(createWords([], { ...ENGLISH, language: 'not a language' }).count('items', 1)).toBe('1 item');
  });
});
