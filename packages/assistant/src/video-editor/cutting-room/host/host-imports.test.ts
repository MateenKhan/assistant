import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HOST_DIR = dirname(fileURLToPath(import.meta.url));
const EDITOR_ROOT = resolve(HOST_DIR, '..', '..');
const SPECIFIER = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
const SOURCE_ENDINGS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

function landsInEditor(file: string, specifier: string): boolean {
  const target = resolve(dirname(file), specifier);
  if (relative(EDITOR_ROOT, target).startsWith('..')) return false;
  return SOURCE_ENDINGS.some((ending) => existsSync(`${target}${ending}`));
}

function outsideImports(file: string, source: string): readonly string[] {
  return [...source.matchAll(SPECIFIER)]
    .map((match) => match[1] ?? '')
    .filter((specifier) => specifier.startsWith('.') && !landsInEditor(file, specifier));
}

function hostSources(): readonly string[] {
  return readdirSync(HOST_DIR)
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
    .map((name) => join(HOST_DIR, name));
}

describe('host imports', () => {
  it('finds a planted import from outside the editor', () => {
    const planted = join(HOST_DIR, 'planted.ts');
    expect(outsideImports(planted, "import { x } from '../../../index';")).toEqual(['../../../index']);
    expect(outsideImports(planted, "export { y } from '../../account/gate';")).toEqual(['../../account/gate']);
    expect(outsideImports(planted, "import { z } from './plan';")).toEqual([]);
  });

  it('keeps every host file inside the video editor', () => {
    const files = hostSources();
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.flatMap((file) => outsideImports(file, readFileSync(file, 'utf8')).map((spec) => `${relative(HOST_DIR, file)}: ${spec}`));
    expect(offenders).toEqual([]);
  });
});
