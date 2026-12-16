import { readPreset, type Preset } from '../presets/preset-record';
import type { PresetStore } from '../presets/preset-store';
import { SERVER_PRESETS } from '../presets/server-presets';
import { ServerRefusal } from '../storage/own-server';
import { keptStore } from '../storage/take-store';
import { PLAN_REFUSALS, planPromptOf, useCloud } from './cloud-state';
import type { CloudDocuments } from './cloud-documents';
import { cloudAllowed } from './sync-rules';
import { keyOf } from '../storage/storage-keys';

type PresetLink = { readonly docId: string; readonly version: number; readonly dirty: boolean };

type Links = { readonly links: Readonly<Record<string, PresetLink>>; readonly tombstones: readonly string[] };

export const CLOUD_PRESETS_KEY = 'cloud-presets';

const NO_LINKS: Links = { links: {}, tombstones: [] };
const SIGNED_OUT_STATUS = 401;
const PRESETS_NEED_PLAN = 'presets_need_plan';
const CLOUD_ID_PREFIX = 'preset-cloud-';

let kept: Links | null = null;
let running: Promise<boolean> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readLinks(saved: unknown): Links {
  if (!isRecord(saved) || !isRecord(saved.links)) return NO_LINKS;
  const links: Record<string, PresetLink> = {};
  for (const [localId, raw] of Object.entries(saved.links))
    if (isRecord(raw) && typeof raw.docId === 'string') links[localId] = { docId: raw.docId, version: typeof raw.version === 'number' ? raw.version : 1, dirty: raw.dirty === true };
  const tombstones = Array.isArray(saved.tombstones) ? saved.tombstones.filter((each): each is string => typeof each === 'string') : [];
  return { links, tombstones };
}

async function links(): Promise<Links> {
  if (kept) return kept;
  const loaded = readLinks(await (await keptStore()).state(keyOf(CLOUD_PRESETS_KEY)).catch(() => null));
  kept ??= loaded;
  return kept;
}

async function keep(next: Links): Promise<void> {
  kept = next;
  await (await keptStore()).putState(keyOf(CLOUD_PRESETS_KEY), next).catch(() => undefined);
}

export function presetJson(preset: Preset): Record<string, unknown> {
  return { kind: preset.kind, name: preset.name, version: preset.version, body: preset.body };
}

export function presetOfDocument(docId: string, json: unknown, savedAt: number): Preset | null {
  return isRecord(json) ? readPreset({ ...json, id: `${CLOUD_ID_PREFIX}${docId}`, savedAt }) : null;
}

export function syncedPresets(device: PresetStore, afterChange: () => void): PresetStore {
  return {
    list: device.list,
    create: async (preset) => {
      await device.create(preset);
      afterChange();
    },
    rename: async (id, name) => {
      await device.rename(id, name);
      const current = await links();
      const link = current.links[id];
      if (link) await keep({ ...current, links: { ...current.links, [id]: { ...link, dirty: true } } });
      afterChange();
    },
    remove: async (id) => {
      await device.remove(id);
      const current = await links();
      const link = current.links[id];
      if (link) {
        const rest = { ...current.links };
        delete rest[id];
        await keep({ links: rest, tombstones: [...current.tombstones, link.docId] });
      }
      afterChange();
    },
  };
}

function noteRefusal(error: unknown): void {
  if (!(error instanceof ServerRefusal)) return;
  if (error.status === SIGNED_OUT_STATUS) useCloud.setState({ mode: 'signed-out' });
  else if (error.code === PRESETS_NEED_PLAN) useCloud.setState({ presetsLocked: { message: error.message, upgradeUrl: error.upgradeUrl } });
  else if (PLAN_REFUSALS.has(error.code)) useCloud.setState({ presetsLocked: planPromptOf(error) });
}

async function runSync(device: PresetStore, server: CloudDocuments): Promise<boolean> {
  let listed;
  try {
    listed = await server.list();
  } catch (error) {
    if (error instanceof ServerRefusal && error.status === SIGNED_OUT_STATUS) useCloud.setState({ mode: 'signed-out' });
    return false;
  }
  const allowed = cloudAllowed(listed.storage);
  useCloud.setState({ mode: allowed ? 'online' : 'device', storage: listed.storage, plansUrl: listed.plansUrl });
  const current = await links();
  const next: Record<string, PresetLink> = { ...current.links };
  const tombstones = new Set(current.tombstones);
  const remoteIds = new Set(listed.remotes.map((remote) => remote.docId));
  const docToLocal = new Map(Object.entries(next).map(([localId, link]) => [link.docId, localId]));
  const local = await device.list();
  const localIds = new Set(local.map((preset) => preset.id));
  let changed = false;
  for (const remote of listed.remotes) {
    if (tombstones.has(remote.docId) || docToLocal.has(remote.docId)) continue;
    const opened = await server.get(remote.docId).catch(() => null);
    const preset = opened ? presetOfDocument(remote.docId, opened.json, Date.now()) : null;
    if (!preset) continue;
    await device.create(preset);
    next[preset.id] = { docId: remote.docId, version: remote.version, dirty: false };
    changed = true;
  }
  for (const [localId, link] of Object.entries(next)) {
    if (remoteIds.has(link.docId) || link.dirty || !localIds.has(localId)) continue;
    await device.remove(localId);
    delete next[localId];
    changed = true;
  }
  let stopped = !allowed || useCloud.getState().presetsLocked !== null;
  for (const docId of tombstones) {
    if (!remoteIds.has(docId)) tombstones.delete(docId);
    else if (!stopped) await server.remove(docId).then(() => tombstones.delete(docId), () => undefined);
  }
  for (const preset of local) {
    if (stopped) break;
    const link = next[preset.id];
    if (link && !link.dirty) continue;
    try {
      const saved = link ? await server.save(link.docId, link.version, preset.name, presetJson(preset)) : await server.create(preset.name, presetJson(preset));
      next[preset.id] = { docId: saved.docId, version: saved.version, dirty: false };
    } catch (error) {
      noteRefusal(error);
      stopped = true;
    }
  }
  await keep({ links: next, tombstones: [...tombstones] });
  return changed;
}

export function syncPresets(device: PresetStore, server: CloudDocuments = SERVER_PRESETS): Promise<boolean> {
  running ??= runSync(device, server)
    .catch(() => false)
    .finally(() => {
      running = null;
    });
  return running;
}
