import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = dirname(fileURLToPath(import.meta.url));
const ADD_ONS = ['cards', 'compare', 'files', 'pictures', 'video-editor'];
const SHARED_WITH_THE_SERVER = 'compare/compare-events.ts';
const IMPORTS = /(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g;
const ENDINGS = ['', '.ts', '.tsx', '/index.ts'];

function fileOf(address: string): string | null {
  return ENDINGS.map((ending) => `${address}${ending}`).find((path) => /\.\w+$/.test(path) && existsSync(path)) ?? null;
}

function reachedFrom(entry: string): string[] {
  const seen = new Set<string>();
  const waiting = [resolve(SRC, entry)];
  for (let path = waiting.pop(); path !== undefined; path = waiting.pop()) {
    if (seen.has(path)) continue;
    seen.add(path);
    if (!/\.tsx?$/.test(path)) continue;
    for (const [, address = ''] of readFileSync(path, 'utf8').matchAll(IMPORTS)) {
      const next = fileOf(resolve(dirname(path), address));
      if (next) waiting.push(next);
    }
  }
  return [...seen].map((path) => relative(SRC, path).replaceAll('\\', '/'));
}

const addOnOf = (path: string): string | undefined => ADD_ONS.find((name) => path.startsWith(`${name}/`));

describe('the parts of the library', () => {
  it('are found by the walk, so an empty result means something', () => {
    const reached = reachedFrom('cards/index.ts');
    expect(reached).toEqual(expect.arrayContaining(['cards/CardView.tsx', 'card-data/answer-card.ts', 'ui/IconButton.tsx']));
    expect(reachedFrom('index.ts').length).toBeGreaterThan(100);
  });

  it.each(['index.ts', 'server/index.ts'])('%s pulls in no add-on for the browser', (entry) => {
    expect(reachedFrom(entry).filter((path) => addOnOf(path) !== undefined && path !== SHARED_WITH_THE_SERVER)).toEqual([]);
  });

  it('do not reach from one add-on into another', () => {
    for (const name of ADD_ONS.filter((part) => existsSync(resolve(SRC, part, 'index.ts')) && part !== 'video-editor')) {
      expect(reachedFrom(`${name}/index.ts`).filter((path) => addOnOf(path) !== undefined && addOnOf(path) !== name), name).toEqual([]);
    }
  });
});
