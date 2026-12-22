import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installEditorHost } from '../host/current';
import { STANDALONE_HOST } from '../host/standalone';
import { hasSoundLibrary } from '../host/hosted';
import { holdUnsaved } from './unsaved-state';
import { databaseName, keyOf, LEGACY_KEY_NAMES } from './storage-keys';
import { useUnitStore } from '../../units/store';

const EDITOR_ROOT = join(__dirname, '..', '..');
const BARE_KEYS = [
  'animate-desk-folded',
  'animate-desk-tool',
  'animate-help-open',
  'animate-phone-pads-lanes',
  'composer-music',
  'composer-cloud-song',
  'composer-music-before-share',
  'composer-pads-share',
  'composer-page-pads-share',
  'composer-page-tool',
  'composer-tutorial-best',
  'timeline-shortcuts',
  'video-editor-share',
  'cloud-presets',
  'cloud-projects',
  'shared-film-design',
  'designs-link',
];
const SWEEP_MS = 60_000;
const ZELVA_LEGACY: Readonly<Record<string, string>> = {
  'unsaved-': 'interior-cutting-room-unsaved-',
  'animate-history-parts': 'interior-animate-history-parts',
  'display-unit': 'interior-studio:display-unit',
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

function fakeStorage(): Storage & { readonly written: string[] } {
  const data = new Map<string, string>();
  const written: string[] = [];
  return {
    written,
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      written.push(key);
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

afterEach(() => {
  installEditorHost(STANDALONE_HOST);
  vi.unstubAllGlobals();
});

describe('storage keys with the default host', () => {
  it('starts every key with the library prefix', () => {
    installEditorHost(STANDALONE_HOST);
    for (const name of [...BARE_KEYS, ...Object.keys(ZELVA_LEGACY)]) expect(keyOf(name).startsWith('airtajal-ve:')).toBe(true);
  });

  it('writes only prefixed keys from the real writers', () => {
    installEditorHost(STANDALONE_HOST);
    const storage = fakeStorage();
    vi.stubGlobal('localStorage', storage);
    holdUnsaved(storage, 'film', { a: 1 });
    useUnitStore.getState().setUnit('inch' as never);
    expect(storage.written.length).toBeGreaterThan(0);
    for (const key of storage.written) expect(key.startsWith('airtajal-ve:')).toBe(true);
  });

  it('passes every storage call in the editor through keyOf', () => {
    const call = /\b(?:localStorage|sessionStorage)\??\.(getItem|setItem|removeItem)\(\s*([^,)]*)/g;
    let seen = 0;
    const bad: string[] = [];
    for (const file of sourceFiles(EDITOR_ROOT)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(call)) {
        seen += 1;
        if (!match[2].startsWith('keyOf(')) bad.push(`${file}: ${match[0]}`);
      }
    }
    expect(seen).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  }, SWEEP_MS);

  it('passes every editor key name through keyOf, directly or by the name that holds it', () => {
    expect(bareKeyUses("const KEY = 'designs-link'; notify(KEY, 'info', text);")).toEqual(["'designs-link'"]);
    expect(bareKeyUses("const S = { savedKey: 'composer-music' }; shelf.getItem(S.savedKey);")).toEqual(["'composer-music'"]);
    expect(bareKeyUses("notify(keyOf('designs-link'), 'info', text);")).toEqual([]);
    expect(bareKeyUses("const KEY = 'designs-link'; notify(keyOf(KEY), 'info', text);")).toEqual([]);
    expect(bareKeyUses("const S = { savedKey: 'composer-music' }; shelf.getItem(keyOf(S.savedKey));")).toEqual([]);
    let seen = 0;
    const bad = sourceFiles(EDITOR_ROOT).flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      seen += BARE_KEYS.filter((name) => text.includes(`'${name}'`)).length;
      return bareKeyUses(text).map((use) => `${file}: ${use}`);
    });
    expect(seen).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  }, SWEEP_MS);
});

function heldByKeyOf(text: string, holder: string | undefined): boolean {
  return holder !== undefined && new RegExp(`keyOf\\(\\s*(?:[\\w.]+\\.)?${holder}\\b`).test(text);
}

function bareKeyUses(text: string): string[] {
  return BARE_KEYS.filter((name) => text.includes(name)).flatMap((name) => {
    const quoted = new RegExp(`(keyOf\\(\\s*)?(?:(\\w+)\\s*[:=]\\s*)?(['"\`])${name}\\3`, 'g');
    return [...text.matchAll(quoted)]
      .filter((match) => match[1] === undefined && !heldByKeyOf(text, match[2]))
      .map((match) => `${match[3]}${name}${match[3]}`);
  });
}

describe('storage keys with an empty prefix', () => {
  it('gives the bare keys unchanged', () => {
    installEditorHost({ ...STANDALONE_HOST, storage: { databaseName: 'x', keyPrefix: '' } });
    for (const name of BARE_KEYS) expect(keyOf(name)).toBe(name);
  });

  it('gives the three Zelva keys their old names', () => {
    installEditorHost({ ...STANDALONE_HOST, storage: { databaseName: 'x', keyPrefix: '' } });
    for (const [name, old] of Object.entries(ZELVA_LEGACY)) {
      expect(keyOf(name)).toBe(old);
      expect(LEGACY_KEY_NAMES[name]).toBe(old);
    }
  });
});

describe('database name and sound library', () => {
  it('follows the host', () => {
    expect(databaseName()).toBe('airtajal-video-editor');
    installEditorHost({ ...STANDALONE_HOST, storage: { databaseName: 'interior-cutting-room', keyPrefix: '' } });
    expect(databaseName()).toBe('interior-cutting-room');
  });

  it('hides the sound library without an address', () => {
    installEditorHost(STANDALONE_HOST);
    expect(hasSoundLibrary()).toBe(false);
    installEditorHost({ ...STANDALONE_HOST, soundLibraryUrl: 'https://sounds.example/' });
    expect(hasSoundLibrary()).toBe(true);
  });
});
