import { SOUND_LIBRARY_BASE_URL } from '../host/hosted';
import { MS_PER_SECOND } from '../model/frames';
import { audioLength } from '../storage/import-media';
import { keptStore, type FileRecord } from '../storage/take-store';
import { kindListOf, SOUND_INDEX_FILE, SOUND_SEARCH_FILE, soundIndexOf, soundKindFile, type SoundKindPage } from './sound-catalogue';
import { libraryFileId, librarySoundIdOf, soundListOf, type SoundItem, type SoundKind } from './sound-list';

export const SOUND_CACHE_NAME = 'film-sounds';

export type LibraryProblem = 'offline' | 'missing' | 'unreachable' | 'unreadable';

export class SoundLibraryError extends Error {
  constructor(readonly problem: LibraryProblem) {
    super(`the sound library is ${problem}`);
  }
}

export type KeptSound = { readonly fileId: string; readonly lengthMs: number };

export type PreviewSource = { readonly url: string; readonly owned: boolean };

const NOT_THERE = new Set([403, 404]);

const loaded = new Map<string, Promise<unknown>>();

export const soundFileUrl = (item: SoundItem): string => `${SOUND_LIBRARY_BASE_URL}${item.file}`;

export const problemOf = (error: unknown): LibraryProblem => (error instanceof SoundLibraryError ? error.problem : 'unreachable');

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

async function soundCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  return caches.open(SOUND_CACHE_NAME).catch(() => null);
}

async function fetched(url: string, cache: Cache | null): Promise<Response> {
  const response = await fetch(url).catch(() => {
    throw new SoundLibraryError(isOffline() ? 'offline' : 'unreachable');
  });
  if (!response.ok) throw new SoundLibraryError(NOT_THERE.has(response.status) ? 'missing' : 'unreachable');
  await cache?.put(url, response.clone()).catch(() => undefined);
  return response;
}

async function freshJson(url: string): Promise<unknown> {
  const cache = await soundCache();
  const response = await fetched(url, cache).catch(async (error: unknown) => {
    const kept = await cache?.match(url);
    if (kept) return kept;
    throw error;
  });
  return response.json().catch(() => {
    throw new SoundLibraryError('unreadable');
  });
}

function libraryJson(file: string): Promise<unknown> {
  const url = `${SOUND_LIBRARY_BASE_URL}${file}`;
  const known = loaded.get(url);
  if (known) return known;
  const loading = freshJson(url);
  loaded.set(url, loading);
  loading.catch(() => loaded.delete(url));
  return loading;
}

function readable<T>(value: T | null): T {
  if (value === null) throw new SoundLibraryError('unreadable');
  return value;
}

export async function loadSoundIndex(): Promise<SoundKindPage[]> {
  return readable(soundIndexOf(await libraryJson(SOUND_INDEX_FILE)));
}

export async function loadSoundKind(kind: SoundKind): Promise<SoundItem[]> {
  return readable(kindListOf(await libraryJson(soundKindFile(kind)), kind));
}

export async function loadSoundSearch(): Promise<SoundItem[]> {
  return readable(soundListOf(await libraryJson(SOUND_SEARCH_FILE)));
}

export async function soundBlob(item: SoundItem): Promise<Blob> {
  const url = soundFileUrl(item);
  const cache = await soundCache();
  const kept = await cache?.match(url);
  return (kept ?? (await fetched(url, cache))).blob();
}

export async function previewSource(item: SoundItem): Promise<PreviewSource> {
  const url = soundFileUrl(item);
  const kept = await (await soundCache())?.match(url);
  if (!kept) return { url, owned: false };
  return { url: URL.createObjectURL(await kept.blob()), owned: true };
}

export async function keepLibrarySound(item: SoundItem): Promise<KeptSound> {
  const blob = await soundBlob(item);
  const lengthMs = await audioLength(blob).catch(() => item.seconds * MS_PER_SECOND);
  const fileId = libraryFileId(item.id);
  await (await keptStore()).putFile({ id: fileId, name: item.title, blob });
  return { fileId, lengthMs };
}

export async function recoveredLibraryFile(fileId: string): Promise<FileRecord | null> {
  const soundId = librarySoundIdOf(fileId);
  if (soundId === null) return null;
  try {
    const item = (await loadSoundSearch()).find((each) => each.id === soundId);
    if (!item) return null;
    const record = { id: fileId, name: item.title, blob: await soundBlob(item) };
    await (await keptStore()).putFile(record);
    return record;
  } catch {
    return null;
  }
}
