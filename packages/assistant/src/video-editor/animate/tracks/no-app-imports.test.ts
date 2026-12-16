import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const EDITOR_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCANNED = ['animate', 'cutting-room'];
const SPECIFIER = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
const APP_ONLY = /^(?:three(?:\/.*)?|(?:\.\.?\/)+(?:camera-kit|camera-screen|camera-unit|scene)(?:\/.*)?)$/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

export function appImports(source: string): string[] {
  return [...source.matchAll(SPECIFIER)].map((match) => match[1] ?? '').filter((specifier) => APP_ONLY.test(specifier));
}

describe('no app-only imports', () => {
  it('finds a planted import of each app-only module', () => {
    const planted = [
      "import { useShotLibrary } from '../camera-screen/shot-library-store';",
      "import { x } from '../../camera-kit/shots/pose';",
      "import { useCameraMoves } from '../camera-unit/move-store';",
      "import { useSceneStore } from '../scene/store';",
      "import * as THREE from 'three';",
      "import { Vector3 } from 'three/src/math/Vector3';",
    ].join('\n');
    expect(appImports(planted)).toHaveLength(6);
    expect(appImports("import { scenery } from './scenery';\nimport { y } from '../camera-tools';")).toEqual([]);
  });

  it('has no file under animate or cutting-room importing the 3D app', () => {
    const files = SCANNED.flatMap((folder) => sources(join(EDITOR_ROOT, folder)));
    expect(files.length).toBeGreaterThan(50);
    const hits = files.flatMap((file) => appImports(readFileSync(file, 'utf8')).map((specifier) => `${file}: ${specifier}`));
    expect(hits).toEqual([]);
  });
});
