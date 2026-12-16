import { loadCamera } from '../camera/camera-link';
import { usedTakeIds } from '../cloud/media-manifest';
import { editorHost } from '../host/current';
import { downloadBlob } from '../host/takes';
import { restoreEdit, useCutting } from '../model/edit-store';
import { restoredEdit } from '../model/restore';
import type { Edit } from '../model/timeline';
import type { TakeKind, TakeRecord } from '../storage/take-store';
import { addTake, useTakes } from '../storage/takes';
import { pause, seek } from '../ui/player';
import { projectStore } from './projects-source';
import { currentProjectId, keepAsNewProject, showProjects, useProjects } from './use-projects';

export const FILM_BUNDLE_VERSION = 1;
export const FILM_BUNDLE_KIND = 'zelva-film';
export const FILM_BUNDLE_EXTENSION = '.zelva-film';

export type EmbeddedTake = {
  readonly id: string;
  readonly name: string;
  readonly kind: TakeKind;
  readonly at: number;
  readonly durationMs: number;
  readonly startMs: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly hasAudio?: boolean;
  readonly mime: string;
  readonly dataBase64: string;
};

export type FilmBundle = {
  readonly version: typeof FILM_BUNDLE_VERSION;
  readonly kind: typeof FILM_BUNDLE_KIND;
  readonly name: string;
  readonly exportedAt: string;
  readonly edit: Edit;
  readonly sceneDocument?: unknown;
  readonly media: readonly EmbeddedTake[];
};

const CHUNK_SIZE = 0x8000;

function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + CHUNK_SIZE);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function base64ToBytes(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function safeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ');
  return (cleaned || 'zelva-project') + FILM_BUNDLE_EXTENSION;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function parseEmbeddedTake(raw: unknown): EmbeddedTake | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || raw.id === '') return null;
  if (typeof raw.name !== 'string' || typeof raw.dataBase64 !== 'string') return null;
  if (raw.kind !== 'video' && raw.kind !== 'photo') return null;
  return {
    id: raw.id,
    name: raw.name,
    kind: raw.kind,
    at: finiteNumber(raw.at, Date.now()),
    durationMs: Math.max(0, finiteNumber(raw.durationMs, 0)),
    startMs: Math.max(0, finiteNumber(raw.startMs, 0)),
    width: Math.max(0, finiteNumber(raw.width, 0)),
    height: Math.max(0, finiteNumber(raw.height, 0)),
    fps: Math.max(0, finiteNumber(raw.fps, 0)),
    ...(typeof raw.hasAudio === 'boolean' ? { hasAudio: raw.hasAudio } : {}),
    mime: typeof raw.mime === 'string' && raw.mime !== '' ? raw.mime : raw.kind === 'photo' ? 'image/png' : 'video/mp4',
    dataBase64: raw.dataBase64,
  };
}

export function parseFilmBundle(rawText: string): FilmBundle | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (parsed.version !== FILM_BUNDLE_VERSION || parsed.kind !== FILM_BUNDLE_KIND) return null;
  if (typeof parsed.name !== 'string' || parsed.name.trim() === '') return null;
  const edit = restoredEdit(parsed.edit);
  if (!edit) return null;
  const media = Array.isArray(parsed.media)
    ? parsed.media.map(parseEmbeddedTake).filter((item): item is EmbeddedTake => item !== null)
    : [];
  return {
    version: FILM_BUNDLE_VERSION,
    kind: FILM_BUNDLE_KIND,
    name: parsed.name.trim(),
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    edit,
    ...(parsed.sceneDocument !== undefined ? { sceneDocument: parsed.sceneDocument } : {}),
    media,
  };
}

export async function buildFilmBundle(name: string, edit: Edit): Promise<FilmBundle> {
  const neededIds = new Set(usedTakeIds(edit));
  const takes = useTakes.getState().takes.filter((take) => neededIds.has(take.id));
  const media: EmbeddedTake[] = [];
  for (const take of takes) {
    const buffer = await take.blob.arrayBuffer();
    media.push({
      id: take.id,
      name: take.name,
      kind: take.kind,
      at: take.at,
      durationMs: take.durationMs,
      startMs: take.startMs,
      width: take.width,
      height: take.height,
      fps: take.fps,
      ...(take.hasAudio !== undefined ? { hasAudio: take.hasAudio } : {}),
      mime: take.blob.type || (take.kind === 'photo' ? 'image/png' : 'video/mp4'),
      dataBase64: bytesToBase64(new Uint8Array(buffer)),
    });
  }
  const sceneBridge = editorHost().scene;
  const sceneDocument = sceneBridge ? await sceneBridge.exportScene() : undefined;
  return {
    version: FILM_BUNDLE_VERSION,
    kind: FILM_BUNDLE_KIND,
    name: name.trim() || 'Untitled project',
    exportedAt: new Date().toISOString(),
    edit,
    ...(sceneDocument !== undefined ? { sceneDocument } : {}),
    media,
  };
}

export async function downloadFilmBundle(name: string, edit: Edit): Promise<void> {
  const bundle = await buildFilmBundle(name, edit);
  const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
  downloadBlob(blob, safeFileName(bundle.name));
}

export async function downloadCurrentFilmBundle(): Promise<void> {
  const id = currentProjectId();
  const meta = id ? useProjects.getState().index.projects.find((item) => item.id === id) : undefined;
  const name = meta?.name ?? 'Untitled project';
  const edit = useCutting.getState().history.present;
  await downloadFilmBundle(name, edit);
}

export async function downloadProjectBundleById(id: string): Promise<void> {
  if (id === currentProjectId()) {
    await downloadCurrentFilmBundle();
    return;
  }
  const meta = useProjects.getState().index.projects.find((item) => item.id === id);
  if (!meta) return;
  const saved = await projectStore().get(id);
  const edit = restoredEdit(saved);
  if (!edit) return;
  await downloadFilmBundle(meta.name, edit);
}

export async function importFilmBundle(file: Blob): Promise<boolean> {
  const raw = await file.text();
  const bundle = parseFilmBundle(raw);
  if (!bundle) return false;

  const existingIds = new Set(useTakes.getState().takes.map((take) => take.id));
  for (const entry of bundle.media) {
    if (existingIds.has(entry.id)) continue;
    const bytes = base64ToBytes(entry.dataBase64);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([buffer], { type: entry.mime });
    const record: TakeRecord = {
      id: entry.id,
      name: entry.name,
      kind: entry.kind,
      at: entry.at,
      durationMs: entry.durationMs,
      startMs: entry.startMs,
      width: entry.width,
      height: entry.height,
      fps: entry.fps,
      blob,
      thumb: entry.kind === 'photo' ? blob : null,
      ...(entry.hasAudio !== undefined ? { hasAudio: entry.hasAudio } : {}),
    };
    await addTake(record, buffer);
  }

  const host = editorHost();
  if (bundle.sceneDocument !== undefined && host.scene) {
    await host.scene.importScene(bundle.sceneDocument);
    await loadCamera(host);
  }

  pause();
  await keepAsNewProject(bundle.name, bundle.edit);
  restoreEdit(bundle.edit);
  useCutting.setState({ selected: null });
  showProjects(false);
  seek(0);
  return true;
}
