import { MS_PER_SECOND } from '../model/frames';
import { audioClip, type Edit } from '../model/timeline';

export type SoundKind = 'effects' | 'music-plain' | 'music-beat' | 'stings' | 'drums' | 'furniture';

export type SoundItem = {
  readonly id: string;
  readonly kind: SoundKind;
  readonly title: string;
  readonly file: string;
  readonly seconds: number;
  readonly tempo: number | null;
  readonly beats: readonly number[];
  readonly rank: number;
  readonly tags: readonly string[];
};

export type SoundKindRow = { readonly kind: SoundKind; readonly name: string };

export const SOUND_KINDS: readonly SoundKindRow[] = [
  { kind: 'effects', name: 'Effects' },
  { kind: 'music-plain', name: 'Music' },
  { kind: 'music-beat', name: 'Beats' },
  { kind: 'stings', name: 'Stings' },
  { kind: 'drums', name: 'Drums' },
  { kind: 'furniture', name: 'Furniture' },
];

export const UNRANKED = Number.MAX_SAFE_INTEGER;

export const SOUND_LIST_FILE = 'sounds.json';

const LIBRARY_FILE_PREFIX = 'sound-';
const SECONDS_PER_MINUTE = 60;
const TENTHS = 10;
const PLAIN_PATH = /^[a-z0-9-]+\/[a-z0-9._-]+\.(mp3|ogg|wav|m4a)$/i;

const KINDS = new Set<string>(SOUND_KINDS.map((row) => row.kind));

type Raw = Record<string, unknown>;

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const isLength = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

export function isPlainSoundPath(path: string): boolean {
  return PLAIN_PATH.test(path) && !path.includes('..');
}

function beatsOf(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((beat): beat is number => typeof beat === 'number' && Number.isFinite(beat) && beat >= 0);
}

function tagsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isText).map((tag) => tag.toLowerCase());
}

export function soundItemOf(raw: Raw): SoundItem | null {
  const { id, kind, title, file, seconds, tempo } = raw;
  if (!isText(id) || !isText(kind) || !KINDS.has(kind) || !isText(title) || !isText(file) || !isPlainSoundPath(file) || !isLength(seconds)) return null;
  return { id, kind: kind as SoundKind, title, file, seconds, tempo: isLength(tempo) ? tempo : null, beats: beatsOf(raw.beats), rank: isLength(raw.rank) ? raw.rank : UNRANKED, tags: tagsOf(raw.tags) };
}

export function soundListOf(value: unknown): SoundItem[] | null {
  if (!value || typeof value !== 'object') return null;
  const items = (value as Raw).items;
  if (!Array.isArray(items)) return null;
  const seen = new Set<string>();
  const sounds: SoundItem[] = [];
  for (const each of items) {
    const item = each && typeof each === 'object' ? soundItemOf(each as Raw) : null;
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    sounds.push(item);
  }
  return sounds;
}

export function soundsOfKind(items: readonly SoundItem[], kind: SoundKind): SoundItem[] {
  return items.filter((item) => item.kind === kind);
}

export function lengthWords(seconds: number): string {
  if (seconds < SECONDS_PER_MINUTE) return `${Math.max(1, Math.round(seconds * TENTHS)) / TENTHS}s`;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${String(whole % SECONDS_PER_MINUTE).padStart(2, '0')}`;
}

export function libraryFileId(soundId: string): string {
  return `${LIBRARY_FILE_PREFIX}${soundId}`;
}

export function librarySoundIdOf(fileId: string): string | null {
  return fileId.startsWith(LIBRARY_FILE_PREFIX) ? fileId.slice(LIBRARY_FILE_PREFIX.length) : null;
}

export function withLibrarySound(film: Edit, item: SoundItem, pieceId: string, lengthMs: number, atMs: number): Edit {
  const durationMs = lengthMs > 0 ? lengthMs : item.seconds * MS_PER_SECOND;
  const piece = { ...audioClip(pieceId, libraryFileId(item.id), item.title, durationMs, Math.max(0, atMs)), sourceId: item.id };
  return { ...film, audio: [...film.audio, piece] };
}
