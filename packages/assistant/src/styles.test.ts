import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

describe('library styles', () => {
  it('never sets variables on the host page root', () => {
    expect(css).not.toMatch(/:root/);
    expect(css).not.toMatch(/(^|[\s,}])(html|body)\s*[{,[:]/);
  });

  it('carries the colour variables on the panel scope element', () => {
    expect(css).toMatch(/\.assistant-root\s*\{[^}]*--assistant-panel:/);
  });
});

const SRC = fileURLToPath(new URL('./', import.meta.url));
const PARTS = ['chat', 'ui', 'voice', 'compare', 'cards', 'theme'];
const ONE_SIDED = /^\s*(?:(?:margin|padding|border)-(?:left|right)(?:-\w+)?|left|right|text-align: (?:left|right)|float|clear)\b.*$/gm;
const FOUR_SIDES = /^\s*(?:margin|padding): (?!env\()(\S+(?:\([^)]*\))?) (\S+(?:\([^)]*\))?) (\S+(?:\([^)]*\))?) (\S+(?:\([^)]*\))?);$/gm;
const CENTRED = /^\s*(?:left|right): 50%;$/;

function stylesIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? stylesIn(path) : name.endsWith('.css') ? [path] : [];
  });
}

function oneSided(text: string): string[] {
  const sides = [...text.matchAll(ONE_SIDED)].map(([line]) => line.trim()).filter((line) => !CENTRED.test(line));
  return [...sides, ...[...text.matchAll(FOUR_SIDES)].filter(([, , right, , left]) => right !== left).map(([line]) => line.trim())];
}

describe('styles of the chat parts', () => {
  it('follow the reading direction: none is tied to the left or the right', () => {
    const files = PARTS.flatMap((part) => stylesIn(join(SRC, part)));
    expect(files.length).toBeGreaterThan(8);
    expect(files.flatMap((path) => oneSided(readFileSync(path, 'utf8')).map((line) => `${relative(SRC, path)}: ${line}`))).toEqual([]);
  });

  it('are read by a check that sees a planted left or right', () => {
    expect(oneSided('a {\n  margin-left: auto;\n  left: 0;\n  right: 50%;\n  text-align: right;\n  padding: 1px 2px 1px 3px;\n  margin: 0 1px 2px 1px;\n}')).toEqual([
      'margin-left: auto;',
      'left: 0;',
      'text-align: right;',
      'padding: 1px 2px 1px 3px;',
    ]);
  });
});
