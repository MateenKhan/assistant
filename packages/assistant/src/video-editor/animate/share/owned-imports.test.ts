import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const EDITOR_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPECIFIER = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
const SOURCE_ENDINGS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const SERVER_ROUTE = '/api/';
const OWNED_FOLDERS = ['animate/share', 'animate/saving'];
const OWNED_FILES = ['animate/project/animate-shared-save.ts', 'composer-app/local-host.ts'];

function landsInEditor(file: string, specifier: string): boolean {
  const target = resolve(dirname(file), specifier);
  if (relative(EDITOR_ROOT, target).startsWith('..')) return false;
  return SOURCE_ENDINGS.some((ending) => existsSync(`${target}${ending}`));
}

function problemsOf(file: string, source: string): readonly string[] {
  const outside = [...source.matchAll(SPECIFIER)]
    .map((match) => match[1] ?? '')
    .filter((specifier) => specifier.startsWith('.') && !landsInEditor(file, specifier));
  return source.includes(SERVER_ROUTE) ? [...outside, SERVER_ROUTE] : outside;
}

function ownedSources(): readonly string[] {
  const inFolders = OWNED_FOLDERS.flatMap((folder) =>
    readdirSync(join(EDITOR_ROOT, folder))
      .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
      .map((name) => join(EDITOR_ROOT, folder, name)),
  );
  return [...inFolders, ...OWNED_FILES.map((file) => join(EDITOR_ROOT, file))];
}

describe('share and saving files stay inside the editor', () => {
  it('finds a planted outside import and a planted server route', () => {
    const planted = join(EDITOR_ROOT, 'animate', 'share', 'planted.ts');
    expect(problemsOf(planted, "import { x } from '../../designs/film-link';")).toEqual(['../../designs/film-link']);
    expect(problemsOf(planted, "const PATH = '/api/video/links';")).toEqual([SERVER_ROUTE]);
    expect(problemsOf(planted, "import { y } from './share-step';")).toEqual([]);
  });

  it('keeps every owned file free of outside imports and server routes', () => {
    const files = ownedSources();
    expect(files.length).toBeGreaterThan(12);
    const offenders = files.flatMap((file) => problemsOf(file, readFileSync(file, 'utf8')).map((problem) => `${relative(EDITOR_ROOT, file)}: ${problem}`));
    expect(offenders).toEqual([]);
  });
});
