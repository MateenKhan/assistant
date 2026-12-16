import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { linkPath, linksPath, listFilmLinks } from '../../animate/share/film-links-api';
import { OWNER_READ_PATH, SHARED_READ_PATH } from '../../animate/media/cloud-clips-plan';
import { askServer, installCloudServer, ServerRefusal } from '../storage/own-server';
import { DOCUMENT_ROUTES } from '../storage/platform-format';
import { installFetchCloud } from './fetch-cloud';

const ZELVA_BASE = ['', 'api', 'video'].join('/');
const OLD_PREFIX = ['', 'api', ''].join('/');
const ROOT = join(__dirname, '..', '..');
const OWNED = ['cutting-room/cloud', 'cutting-room/share', 'cutting-room/storage/own-server.ts', 'cutting-room/storage/platform-format.ts', 'animate/share', 'animate/saving', 'animate/project', 'animate/media', 'composer-app/local-host.ts'];

type Call = { readonly url: string; readonly method: string };

function countingFetch(calls: Call[]) {
  return (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? 'GET' });
    return Promise.resolve(new Response(JSON.stringify({ links: [], mayEdit: true }), { status: 200 }));
  };
}

function filesUnder(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => filesUnder(join(path, name)));
}

afterEach(() => installCloudServer(null));

describe('cloud goes through the host', () => {
  it('with no cloud installed, asking the server refuses and no fetch happens', async () => {
    const calls: Call[] = [];
    globalThis.fetch = countingFetch(calls) as typeof fetch;
    await expect(askServer(DOCUMENT_ROUTES['video-project'], 'GET')).rejects.toBeInstanceOf(ServerRefusal);
    expect(calls).toEqual([]);
  });

  it('the fetch adapter builds the same addresses Zelva used', async () => {
    const calls: Call[] = [];
    installFetchCloud({ baseUrl: `${ZELVA_BASE}/`, fetch: countingFetch(calls) });
    await askServer(DOCUMENT_ROUTES['video-project'], 'GET');
    await askServer(DOCUMENT_ROUTES['video-preset'], 'POST', {});
    await askServer(OWNER_READ_PATH, 'POST', {});
    await askServer(SHARED_READ_PATH, 'POST', {});
    await listFilmLinks('film 1');
    await askServer(linkPath('f', 'l'), 'DELETE');
    expect(calls).toEqual([
      { url: `${ZELVA_BASE}/projects`, method: 'GET' },
      { url: `${ZELVA_BASE}/presets`, method: 'POST' },
      { url: `${ZELVA_BASE}/media/read`, method: 'POST' },
      { url: `${ZELVA_BASE}/shared/media/read`, method: 'POST' },
      { url: `${ZELVA_BASE}/links?id=film%201`, method: 'GET' },
      { url: `${ZELVA_BASE}/links/item?id=f&share=l`, method: 'DELETE' },
    ]);
    expect(linksPath('x')).toBe('/links?id=x');
  });

  it('a fake cloud receives the calls with their arguments', async () => {
    const calls: Call[] = [];
    installFetchCloud({ baseUrl: 'https://fake.example', fetch: countingFetch(calls) });
    await askServer('/projects/item?id=a', 'PUT', { version: 2 });
    expect(calls).toEqual([{ url: 'https://fake.example/projects/item?id=a', method: 'PUT' }]);
  });

  it('no owned file names a server route', () => {
    const files = OWNED.flatMap((path) => filesUnder(join(ROOT, path))).filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThan(20);
    const named = files.filter((file) => readFileSync(file, 'utf8').includes(OLD_PREFIX));
    expect(named).toEqual([]);
  });
});
