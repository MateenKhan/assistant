import { describe, expect, it } from 'vitest';
import { createWords } from './create-words';
import { changedOnly, labelsOf } from './labels-of';
import type { LanguageFile } from './language-file';
import { wordsFor } from './words-for';

type Labels = { send: string; count: (count: number) => string };

const ENGLISH: LanguageFile = { version: 1, language: 'en', strings: { 'box.send': 'Send', 'box.count.one': '{count} file', 'box.count.other': '{count} files', 'other.send': 'No' } };
const HINDI: LanguageFile = { version: 1, language: 'hi', strings: { 'box.send': 'भेजें' } };
const boxLabels = labelsOf<Labels>('box', ENGLISH, { count: (words, key) => (count) => words.count(key, count) });

describe('labels made from a language file', () => {
  it('hold the plain texts of their own part and the texts with values', () => {
    const labels = boxLabels(createWords([], ENGLISH));
    expect(labels.send).toBe('Send');
    expect([labels.count(1), labels.count(2)]).toEqual(['1 file', '2 files']);
    expect(Object.keys(labels).sort()).toEqual(['count', 'send']);
  });

  it('follow the language and fall back to English text by text', () => {
    const labels = boxLabels(createWords([HINDI], ENGLISH));
    expect(labels.send).toBe('भेजें');
    expect(labels.count(3)).toBe('3 files');
  });

  it('stay the same object for the same words, so nothing is drawn again for no reason', () => {
    const files = [HINDI];
    expect(wordsFor(files, ENGLISH)).toBe(wordsFor(files, ENGLISH));
    expect(boxLabels(wordsFor(files, ENGLISH))).toBe(boxLabels(wordsFor(files, ENGLISH)));
  });

  it('let a caller replace only what it changed', () => {
    const usual = { send: 'Send', stop: 'Stop', rows: 8 };
    expect(changedOnly<typeof usual>({ ...usual, stop: 'Halt', rows: undefined }, usual)).toEqual({ stop: 'Halt' });
  });
});
