import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../', import.meta.url));
const PARTS = ['chat', 'ui', 'voice', 'compare', 'cards', 'theme', 'language'];
const ATTRIBUTE = /\b(?:aria-label|aria-description|title|placeholder|alt)=(?:"([^"]*[A-Za-z][^"]*)"|\{\s*['"`]([^'"`$]*[A-Za-z][^'"`$]*)['"`])/g;
const BETWEEN_TAGS = /<[a-z][\w-]*(?:\s[^<>]*)?>\s*([A-Za-z][^<>{}]*)\s*</g;

function fixedTexts(source: string): string[] {
  const found = [...source.matchAll(ATTRIBUTE)].map((match) => match[1] ?? match[2] ?? '');
  return [...found, ...[...source.matchAll(BETWEEN_TAGS)].map((match) => (match[1] ?? '').trim())];
}

function componentsIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return componentsIn(path);
    return name.endsWith('.tsx') && !name.endsWith('.test.tsx') ? [path] : [];
  });
}

describe('the components', () => {
  it('hold no text of their own: every text comes from a language file', () => {
    const files = PARTS.flatMap((part) => componentsIn(join(SRC, part)));
    expect(files.length).toBeGreaterThan(50);
    expect(files.flatMap((path) => fixedTexts(readFileSync(path, 'utf8')).map((text) => `${relative(SRC, path)}: ${text}`))).toEqual([]);
  });

  it('are read by a scan that sees a planted text', () => {
    expect(fixedTexts('<IconButton aria-label="Close" /><p className="a">Hello there</p><input placeholder={`Ask`} />')).toEqual(['Close', 'Ask', 'Hello there']);
    expect(fixedTexts("<IconButton aria-label={labels.close} /><p>{words.say('a.b')}</p>")).toEqual([]);
  });
});
