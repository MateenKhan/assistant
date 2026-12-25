import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LanguageFile } from './language-file';

const FOLDERS = ['chat-language', 'ui', 'cards', 'compare'];
const PLURAL = /\.(?:zero|one|two|few|many)$/;

const read = (folder: string, name: string): LanguageFile =>
  JSON.parse(readFileSync(new URL(`../${folder}/languages/${name}`, import.meta.url), 'utf8')) as LanguageFile;
const namesIn = (folder: string): string[] => readdirSync(new URL(`../${folder}/languages/`, import.meta.url)).filter((name) => name.endsWith('.json'));
const placesIn = (text: string): string[] => [...text.matchAll(/\{[\w-]+\}/g)].map(([place]) => place).sort();
const plain = (file: LanguageFile): string[] => Object.keys(file.strings).filter((key) => !PLURAL.test(key)).sort();

function problemsIn(file: LanguageFile, english: LanguageFile): string[] {
  const problems: string[] = [];
  for (const key of plain(english)) if (!Object.hasOwn(file.strings, key)) problems.push(`${key} is missing`);
  for (const [key, text] of Object.entries(file.strings)) {
    const model = english.strings[key] ?? english.strings[key.replace(PLURAL, '.other')];
    if (model === undefined) problems.push(`${key} is unknown`);
    else if (text.trim() === '') problems.push(`${key} is empty`);
    else if (!PLURAL.test(key) && placesIn(text).join() !== placesIn(model).join()) problems.push(`${key} has other places`);
  }
  return problems;
}

const FILES = FOLDERS.flatMap((folder) => namesIn(folder).map((name) => [folder, name] as const));

describe('the language files of every part', () => {
  it('come in English and Hindi for each part', () => {
    for (const folder of FOLDERS) expect(namesIn(folder), folder).toEqual(expect.arrayContaining(['en.json', 'hi.json']));
  });

  it.each(FILES)('%s/%s has every text, with the same places to fill', (folder, name) => {
    const file = read(folder, name);
    expect(file.version).toBe(1);
    expect(`${file.language}.json`).toBe(name);
    expect(problemsIn(file, read(folder, 'en.json'))).toEqual([]);
  });

  it('never use one key for two parts, so one file can hold them all', () => {
    const keys = FOLDERS.flatMap((folder) => Object.keys(read(folder, 'en.json').strings));
    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });

  it('are checked by a test that sees a missing, an empty, an unknown and a broken text', () => {
    const english: LanguageFile = { version: 1, language: 'en', strings: { a: 'A {name}', b: 'B', c: 'C', 'd.other': 'D {count}' } };
    const broken: LanguageFile = { version: 1, language: 'hi', strings: { a: 'ए', b: ' ', x: 'एक्स', 'd.other': 'डी {count}', 'd.one': 'डी' } };
    expect(problemsIn(broken, english)).toEqual(['c is missing', 'a has other places', 'b is empty', 'x is unknown']);
  });
});
