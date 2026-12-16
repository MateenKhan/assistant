import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const EDITOR_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const BARE_IMPORT = /^import\s+['"]([^'"]+)['"];?\s*$/;
const KEPT_BARE = /\.css$/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

export function bareScriptImports(text: string): string[] {
  return text
    .split('\n')
    .map((line) => BARE_IMPORT.exec(line.trim())?.[1])
    .filter((target): target is string => target !== undefined && !KEPT_BARE.test(target));
}

describe('nothing in the editor depends on an import the package build drops', () => {
  it('finds a bare script import when there is one', () => {
    expect(bareScriptImports("import './text-host';\nimport '../styles/global.css';")).toEqual(['./text-host']);
  });

  it('has no bare script imports, since the package marks only stylesheets as having side effects', { timeout: 60_000 }, () => {
    const found = sourceFiles(EDITOR_DIR).flatMap((file) =>
      bareScriptImports(readFileSync(file, 'utf8')).map((target) => `${relative(EDITOR_DIR, file)} imports ${target}`),
    );
    expect(found).toEqual([]);
  });
});
