import { editHasContent } from '../model/edit-content';
import { restoredEdit } from '../model/restore';
import { EMPTY_EDIT } from '../model/timeline';
import { DEVICE_PROJECTS, newProjectId } from '../projects/device-projects';
import type { ProjectMeta } from '../projects/project-record';
import type { ProjectStore } from '../projects/project-store';
import { SERVER_PROJECTS } from '../projects/server-projects';
import { ServerRefusal } from '../storage/own-server';
import { keptStore } from '../storage/take-store';
import { useTakes } from '../storage/takes';
import type { CloudDocuments } from './cloud-documents';
import { PLAN_REFUSALS, planPromptOf, replacedWords, useCloud } from './cloud-state';
import { type MediaEntry, mediaOf, readMedia } from './media-manifest';
import { projectFile, projectIdOf, readProjectFile } from './project-file';
import { cloudAllowed, contentMark, type Link, NEW_LINK, planSync } from './sync-rules';
import { keyOf } from '../storage/storage-keys';

export type ProjectLink = Link & { readonly media: readonly MediaEntry[] };

type Links = { readonly links: Readonly<Record<string, ProjectLink>>; readonly tombstones: readonly string[] };

export type SyncApplied = { readonly changed: readonly string[]; readonly removed: readonly string[] };

export const CLOUD_PROJECTS_KEY = 'cloud-projects';
export const SYNC_DELAY_MS = 1500;

const NO_LINKS: Links = { links: {}, tombstones: [] };
const SIGNED_OUT_STATUS = 401;
const CONFLICT_STATUS = 409;

let kept: Links | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let again = false;
const touched = new Set<string>();
let applied: (change: SyncApplied) => Promise<void> = async () => undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readLinks(saved: unknown): Links {
  if (!isRecord(saved) || !isRecord(saved.links)) return NO_LINKS;
  const links: Record<string, ProjectLink> = {};
  for (const [localId, raw] of Object.entries(saved.links)) {
    if (!isRecord(raw)) continue;
    links[localId] = {
      docId: typeof raw.docId === 'string' ? raw.docId : null,
      version: typeof raw.version === 'number' ? raw.version : 0,
      dirty: raw.dirty === true,
      mark: typeof raw.mark === 'string' ? raw.mark : null,
      media: readMedia(raw.media),
    };
  }
  const tombstones = Array.isArray(saved.tombstones) ? saved.tombstones.filter((each): each is string => typeof each === 'string') : [];
  return { links, tombstones };
}

async function links(): Promise<Links> {
  if (kept) return kept;
  const loaded = readLinks(await (await keptStore()).state(keyOf(CLOUD_PROJECTS_KEY)).catch(() => null));
  kept ??= loaded;
  return kept;
}

async function keep(next: Links): Promise<void> {
  kept = next;
  await (await keptStore()).putState(keyOf(CLOUD_PROJECTS_KEY), next).catch(() => undefined);
}

export function onSyncApplied(listener: (change: SyncApplied) => Promise<void>): void {
  applied = listener;
}

export async function projectMedia(localId: string): Promise<readonly MediaEntry[]> {
  return (await links()).links[localId]?.media ?? [];
}

export async function cloudDocIdOf(localId: string): Promise<string | null> {
  const before = (await links()).links[localId];
  if (before?.docId && !before.dirty) return before.docId;
  await syncProjects();
  return (await links()).links[localId]?.docId ?? null;
}

function syncWorthwhile(): boolean {
  const { mode } = useCloud.getState();
  return mode !== 'device' && mode !== 'signed-out';
}

export function scheduleSync(delayMs = SYNC_DELAY_MS): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncProjects();
  }, delayMs);
}

async function markChanged(localId: string): Promise<void> {
  touched.add(localId);
  const current = await links();
  const link = current.links[localId];
  if (!link || !link.dirty)
    await keep({ ...current, links: { ...current.links, [localId]: { ...(link ?? { ...NEW_LINK, media: [] }), dirty: true } } });
  if (syncWorthwhile()) scheduleSync();
}

async function markRemoved(localId: string): Promise<void> {
  const current = await links();
  const link = current.links[localId];
  if (!link) return;
  const rest = { ...current.links };
  delete rest[localId];
  await keep({ links: rest, tombstones: link.docId ? [...current.tombstones, link.docId] : current.tombstones });
  if (syncWorthwhile()) scheduleSync();
}

export function syncedProjects(device: ProjectStore): ProjectStore {
  return {
    list: device.list,
    get: device.get,
    create: async (meta, edit) => {
      await device.create(meta, edit);
      await markChanged(meta.id);
    },
    update: async (id, edit, facts) => {
      await device.update(id, edit, facts);
      await markChanged(id);
    },
    patch: async (id, change) => {
      await device.patch(id, change);
      if (change.name !== undefined) await markChanged(id);
    },
    remove: async (id) => {
      await device.remove(id);
      await markRemoved(id);
    },
  };
}

type Run = { links: Record<string, ProjectLink>; tombstones: string[]; changed: string[]; removed: string[]; stopped: boolean };

async function download(
  server: CloudDocuments,
  run: Run,
  docId: string,
  localId: string | null,
  replacesChange: boolean,
  metas: Map<string, ProjectMeta>,
): Promise<void> {
  const document = await server.get(docId);
  const wanted = localId ?? projectIdOf(document.json);
  const id = localId ?? (wanted && !metas.has(wanted) ? wanted : newProjectId());
  const before = metas.get(id);
  const opened = readProjectFile(document.json, id, before?.openedAt ?? Date.now());
  if (!opened) return;
  if (before) {
    await DEVICE_PROJECTS.update(id, opened.edit, opened.meta);
    if (before.name !== opened.meta.name) await DEVICE_PROJECTS.patch(id, { name: opened.meta.name });
  } else await DEVICE_PROJECTS.create(opened.meta, opened.edit);
  metas.set(id, opened.meta);
  run.links[id] = {
    docId,
    version: document.version,
    dirty: false,
    mark: contentMark(JSON.stringify(projectFile(opened.meta, opened.edit, opened.media))),
    media: opened.media,
  };
  run.changed.push(id);
  touched.delete(id);
  if (replacesChange) useCloud.setState({ notice: replacedWords(opened.meta.name) });
}

async function send(
  server: CloudDocuments,
  run: Run,
  localId: string,
  meta: ProjectMeta,
  docId: string | null,
  version: number,
): Promise<void> {
  const before = run.links[localId] ?? { ...NEW_LINK, media: [] };
  const edit = restoredEdit(await DEVICE_PROJECTS.get(localId)) ?? EMPTY_EDIT;
  const media = mediaOf(edit, useTakes.getState().takes, before.media);
  const file = projectFile(meta, edit, media);
  if (docId === null && !editHasContent(edit)) return;
  const mark = contentMark(JSON.stringify(file));
  touched.delete(localId);
  if (docId !== null && mark === before.mark) {
    run.links[localId] = { ...before, dirty: touched.has(localId) };
    return;
  }
  const saved = docId === null ? await server.create(meta.name, file) : await server.save(docId, version, meta.name, file);
  run.links[localId] = { docId: saved.docId, version: saved.version, dirty: touched.has(localId), mark, media };
}

function stopFor(error: unknown): boolean {
  if (!(error instanceof ServerRefusal)) return false;
  if (error.status === SIGNED_OUT_STATUS) {
    useCloud.setState({ mode: 'signed-out' });
    return true;
  }
  if (PLAN_REFUSALS.has(error.code)) {
    useCloud.setState({ quota: planPromptOf(error) });
    return true;
  }
  return error.status === 0;
}

async function uploadAll(
  server: CloudDocuments,
  run: Run,
  work: readonly { localId: string; docId: string | null; version: number }[],
  metas: Map<string, ProjectMeta>,
): Promise<void> {
  for (const { localId, docId, version } of work) {
    const meta = metas.get(localId);
    if (!meta || run.stopped) continue;
    try {
      await send(server, run, localId, meta, docId, version);
    } catch (error) {
      if (error instanceof ServerRefusal && error.status === CONFLICT_STATUS && docId !== null)
        await download(server, run, docId, localId, true, metas);
      else if (stopFor(error)) run.stopped = true;
    }
  }
}

async function runSync(server: CloudDocuments): Promise<void> {
  let listed;
  try {
    listed = await server.list();
  } catch (error) {
    useCloud.setState({ mode: error instanceof ServerRefusal && error.status === SIGNED_OUT_STATUS ? 'signed-out' : 'unreachable' });
    return;
  }
  const allowed = cloudAllowed(listed.storage);
  useCloud.setState({
    mode: allowed ? 'online' : 'device',
    storage: listed.storage,
    plansUrl: listed.plansUrl,
    ...(allowed ? {} : { quota: null }),
  });
  if (!allowed) return;
  const current = await links();
  const index = await DEVICE_PROJECTS.list();
  const metas = new Map(index.projects.map((meta) => [meta.id, meta]));
  const plan = planSync([...metas.keys()], current.links, listed.remotes, current.tombstones);
  const run: Run = { links: { ...current.links }, tombstones: [...current.tombstones], changed: [], removed: [], stopped: false };
  const remoteIds = new Set(listed.remotes.map((remote) => remote.docId));
  run.tombstones = run.tombstones.filter((docId) => remoteIds.has(docId));
  for (const docId of plan.dropRemote) {
    await server.remove(docId).then(
      () => (run.tombstones = run.tombstones.filter((each) => each !== docId)),
      () => undefined,
    );
  }
  for (const each of plan.downloads)
    await download(server, run, each.docId, each.localId, each.replacesChange, metas).catch(() => undefined);
  for (const localId of plan.dropLocal) {
    await DEVICE_PROJECTS.remove(localId);
    delete run.links[localId];
    metas.delete(localId);
    run.removed.push(localId);
  }
  await uploadAll(server, run, [...plan.uploads, ...plan.creates.map((localId) => ({ localId, docId: null, version: 0 }))], metas);
  await keep({ links: run.links, tombstones: run.tombstones });
  if (run.changed.length > 0 || run.removed.length > 0) await applied({ changed: run.changed, removed: run.removed });
}

export function syncProjects(server: CloudDocuments = SERVER_PROJECTS): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = runSync(server)
    .catch(() => undefined)
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        scheduleSync(0);
      }
    });
  return running;
}
