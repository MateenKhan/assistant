import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LanguageFile } from '../language/language-file';
import { CARDS_ENGLISH } from './card-words';

const FOLDER = new URL('./languages/', import.meta.url);
const FILES = readdirSync(FOLDER).filter((name) => name.endsWith('.json'));
const placesIn = (text: string): string[] => [...text.matchAll(/\{[\w-]+\}/g)].map(([place]) => place).sort();

describe('the language files of the cards', () => {
  it('come in more than one language', () => {
    expect(FILES).toEqual(expect.arrayContaining(['en.json', 'hi.json']));
  });

  it.each(FILES)('%s has every text of the English file, with the same places to fill', (name) => {
    const file = JSON.parse(readFileSync(new URL(name, FOLDER), 'utf8')) as LanguageFile;
    expect(file.version).toBe(1);
    expect(`${file.language}.json`).toBe(name);
    expect(Object.keys(file.strings).sort()).toEqual(Object.keys(CARDS_ENGLISH.strings).sort());
    for (const [key, text] of Object.entries(file.strings)) {
      expect(text.trim(), key).not.toBe('');
      expect(placesIn(text), key).toEqual(placesIn(CARDS_ENGLISH.strings[key]!));
    }
  });
});
