import type { EditorFilmPart } from '../host/contract';
import { installedHost } from '../host/current';
import { filmLengthMs } from './film-length';
import type { Edit } from './timeline';

type Rec = Readonly<Record<string, unknown>>;

type ContentCheck = Pick<EditorFilmPart, 'id' | 'hasContent'>;

function isRecord(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const listed = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

function hasTexts(text: unknown): boolean {
  return isRecord(text) && listed(text.textTracks).some((track) => isRecord(track) && listed(track.items).length > 0);
}

function hasClips(media: unknown): boolean {
  return isRecord(media) && listed(media.clips).length > 0;
}

const BUILT_IN_CONTENT: readonly ContentCheck[] = [
  { id: 'text', hasContent: hasTexts },
  { id: 'media', hasContent: hasClips },
  { id: 'music', hasContent: (raw) => raw !== undefined },
];

const LAYOUT_PARTS: readonly string[] = ['kind', 'version', 'tracks', 'sound'];

function contentChecks(): readonly ContentCheck[] {
  return [...BUILT_IN_CONTENT, ...(installedHost()?.filmParts ?? [])];
}

function hasUnknownPart(film: Rec, judged: ReadonlySet<string>): boolean {
  return Object.keys(film).some((key) => !judged.has(key) && film[key] !== undefined);
}

export function filmHasContent(film: unknown): boolean {
  if (!isRecord(film)) return false;
  const checks = contentChecks();
  if (checks.some((check) => check.hasContent(film[check.id]))) return true;
  return hasUnknownPart(film, new Set([...LAYOUT_PARTS, ...checks.map((check) => check.id)]));
}

export function editHasContent(edit: Edit): boolean {
  return filmLengthMs(edit) > 0 || filmHasContent(edit.film);
}
