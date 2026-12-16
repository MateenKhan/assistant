import { DEFAULT_SHOT_ID, defaultSettings, shotRowById } from '../../camera-kit/shots/library/shot-table';
import { filmLengthMs } from './film-length';
import type { Edit } from './timeline';

type Rec = Readonly<Record<string, unknown>>;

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

function shotChanged(byId: Rec, shotId: string): boolean {
  const row = shotRowById(shotId);
  return row === undefined || JSON.stringify(byId[shotId]) !== JSON.stringify(defaultSettings(row));
}

function hasShots(shots: unknown): boolean {
  if (!isRecord(shots)) return false;
  if (listed(shots.sequence).length > 0 || shots.shotId !== DEFAULT_SHOT_ID) return true;
  const byId = isRecord(shots.byId) ? shots.byId : {};
  return Object.keys(byId).some((id) => id !== DEFAULT_SHOT_ID || shotChanged(byId, id));
}

export function filmHasContent(film: unknown): boolean {
  if (!isRecord(film)) return false;
  return (
    hasTexts(film.text) ||
    hasClips(film.media) ||
    film.music !== undefined ||
    listed(film.events).length > 0 ||
    listed(film.loops).length > 0 ||
    hasShots(film.shots)
  );
}

export function editHasContent(edit: Edit): boolean {
  return filmLengthMs(edit) > 0 || filmHasContent(edit.film);
}
