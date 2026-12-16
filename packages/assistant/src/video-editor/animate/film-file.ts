import {
  applyMediaFilm,
  currentMediaFilm,
  FILM_FILE_EXTENSION,
  FILM_KIND,
  FILM_VERSION,
  type FilmPart,
  isFilmRecord,
  MEDIA_FILM_PARTS,
  type MediaFilm,
  parsedFilmSound,
  type RawFilm,
  watchParts,
} from './film-media';
import type { SavedSound } from './sound/sound-save';
import { installComposerHost } from './composer-host';
import { installAnimateTextHost } from './text-host';

installAnimateTextHost();
installComposerHost();

export { FILM_FILE_EXTENSION, FILM_KIND, FILM_VERSION };

type FilmData = { readonly sound?: SavedSound };

export type FilmFile = MediaFilm;

export const FILM_PARTS: readonly FilmPart[] = MEDIA_FILM_PARTS;

export function parsedFilm(data: unknown): FilmData | null {
  if (!isFilmRecord(data)) return null;
  const sound = parsedFilmSound(data);
  if (sound === null) return null;
  return sound ? { sound } : {};
}

export function watchFilm(changed: () => void): (() => void)[] {
  return watchParts(FILM_PARTS, changed);
}

export function currentFilm(): FilmFile {
  return currentMediaFilm();
}

export function filmFileText(): string {
  return JSON.stringify(currentFilm());
}

export function applyFilm(data: unknown): boolean {
  const film = parsedFilm(data);
  if (!film) return false;
  applyMediaFilm(data as RawFilm, film.sound);
  return true;
}
