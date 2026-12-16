import { askServer, itemPath, SERVER_UNREACHABLE, ServerRefusal, type ServerBody } from '../storage/own-server';
import type { CloudStorage, Remote } from './sync-rules';

export type CloudList = { readonly remotes: readonly Remote[]; readonly storage: CloudStorage | null; readonly plansUrl: string | null };

export type CloudDocument = { readonly docId: string; readonly version: number };

export type CloudDocuments = {
  readonly list: () => Promise<CloudList>;
  readonly get: (docId: string) => Promise<CloudDocument & { readonly json: unknown }>;
  readonly create: (title: string, json: unknown) => Promise<CloudDocument>;
  readonly save: (docId: string, version: number, title: string, json: unknown) => Promise<CloudDocument>;
  readonly remove: (docId: string) => Promise<void>;
};

const MOST_PAGES = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function readStorage(value: unknown): CloudStorage | null {
  if (!isRecord(value)) return null;
  const limitBytes = value.limitBytes === null ? null : finiteOr(value.limitBytes, 0);
  return { usedBytes: finiteOr(value.usedBytes, 0), limitBytes, enabled: value.enabled === true };
}

function documentOf(body: ServerBody): CloudDocument {
  const raw = isRecord(body.document) ? body.document : {};
  if (typeof raw.id !== 'string') throw new Error('The saved copy came back without its name.');
  return { docId: raw.id, version: finiteOr(raw.version, 1) };
}

function remotesOf(body: ServerBody): Remote[] {
  if (!Array.isArray(body.documents)) return [];
  return body.documents.flatMap((row) => (isRecord(row) && typeof row.id === 'string' ? [{ docId: row.id, version: finiteOr(row.version, 1) }] : []));
}

export function cloudDocuments(route: string): CloudDocuments {
  return {
    list: async () => {
      const first = await askServer(route, 'GET');
      if (!Array.isArray(first.documents)) throw new ServerRefusal(0, SERVER_UNREACHABLE);
      const remotes = remotesOf(first);
      const total = finiteOr(first.total, remotes.length);
      for (let page = 2; remotes.length < total && page <= MOST_PAGES; page += 1) {
        const more = remotesOf(await askServer(`${route}?page=${page}`, 'GET'));
        if (more.length === 0) break;
        remotes.push(...more);
      }
      return { remotes, storage: readStorage(first.storage), plansUrl: typeof first.plansUrl === 'string' ? first.plansUrl : null };
    },
    get: async (docId) => {
      const body = await askServer(itemPath(route, docId), 'GET');
      return { ...documentOf(body), json: body.json };
    },
    create: async (title, json) => documentOf(await askServer(route, 'POST', { title, json })),
    save: async (docId, version, title, json) => documentOf(await askServer(itemPath(route, docId), 'PUT', { version, title, json })),
    remove: async (docId) => {
      await askServer(itemPath(route, docId), 'DELETE', {});
    },
  };
}
