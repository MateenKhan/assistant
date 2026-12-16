import { applyMusic, type ComposerMusic, currentMusic, useComposer } from '../packages/composer';
import { loadAnimateText, savedAnimateText, useAnimateText } from '../packages/text';
import { useAdjustments } from './adjust/adjustment-store';
import { applyMedia, currentMedia, type SavedMedia } from './media/media-file';
import { useAnimateMedia } from './media/media-store';
import { useAnimateAudio } from './rows/audio-store';
import { applySound, parsedSound, type SavedSound, savedSound } from './sound/sound-save';
import { useSoundSettings } from './sound/sound-settings';
import { restoreTrackLayout, type SavedTrackLayout, savedTrackLayout, tidySoundRowsOfOlderFilm } from './tracks/track-file';
import { useTracks } from './tracks/track-store';
import { useVideoClips } from './video-clips';

export const FILM_KIND = 'film';
export const FILM_VERSION = 1;
export const FILM_FILE_EXTENSION = '.zelva';
const FALLBACK_NAME = 'Zelva';
const UNTITLED = 'Untitled design';
const UNSAFE_NAME = /[<>:"/\\|?*\u0000-\u001f]/g;

export type MediaFilm = {
  readonly kind: typeof FILM_KIND;
  readonly version: typeof FILM_VERSION;
  readonly media?: SavedMedia;
  readonly text?: ReturnType<typeof savedAnimateText>;
  readonly music?: ComposerMusic;
  readonly tracks?: SavedTrackLayout;
  readonly sound?: SavedSound;
};

type Raw = {
  readonly media?: unknown;
  readonly tracks?: unknown;
  readonly text?: unknown;
  readonly music?: unknown;
  readonly sound?: unknown;
};

export type RawFilm = Raw;

export function isFilmRecord(data: unknown): data is RawFilm {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  const { kind, version } = data as { readonly kind?: unknown; readonly version?: unknown };
  return kind === FILM_KIND && version === FILM_VERSION;
}

export type FilmStore = { readonly subscribe: (listener: () => void) => () => void };

export type FilmPart = {
  readonly part: string;
  readonly stores: readonly FilmStore[];
  readonly kept: () => readonly unknown[];
  readonly write: () => Readonly<Record<string, unknown>>;
};

export function partOf(part: string, value: unknown): Readonly<Record<string, unknown>> {
  return value === undefined ? {} : { [part]: value };
}

export const MEDIA_FILM_PARTS: readonly FilmPart[] = [
  {
    part: 'media',
    stores: [useVideoClips, useAnimateMedia, useAdjustments],
    kept: () => {
      const { shape, custom, fps } = useAnimateMedia.getState();
      return [useVideoClips.getState().clips, shape, custom, fps, useAdjustments.getState().layers];
    },
    write: () => partOf('media', currentMedia()),
  },
  {
    part: 'music',
    stores: [useComposer],
    kept: () => [useComposer.getState()],
    write: () => partOf('music', currentMusic()),
  },
  {
    part: 'tracks',
    stores: [useTracks, useVideoClips],
    kept: () => {
      const { order, assigned, rows } = useTracks.getState();
      return [order, assigned, rows, useVideoClips.getState().clips];
    },
    write: () => partOf('tracks', savedTrackLayout()),
  },
  {
    part: 'text',
    stores: [useAnimateText],
    kept: () => [useAnimateText.getState().textTracks, useAnimateText.getState().eventList],
    write: () => partOf('text', savedAnimateText()),
  },
  {
    part: 'sound',
    stores: [useAnimateAudio, useSoundSettings],
    kept: () => {
      const { noise, evenLoudness, lines } = useSoundSettings.getState();
      return [useAnimateAudio.getState().clips, noise, evenLoudness, lines];
    },
    write: () => partOf('sound', savedSound()),
  },
];

export function writtenParts(parts: readonly FilmPart[]): Readonly<Record<string, unknown>> {
  return Object.assign({}, ...parts.map((part) => part.write()));
}

export function sameKept(before: readonly unknown[], after: readonly unknown[]): boolean {
  return before.length === after.length && before.every((value, index) => value === after[index]);
}

export function watchParts(parts: readonly FilmPart[], changed: () => void): (() => void)[] {
  return parts.flatMap((part) => {
    let last = part.kept();
    return part.stores.map((store) =>
      store.subscribe(() => {
        const next = part.kept();
        if (sameKept(last, next)) return;
        last = next;
        changed();
      }),
    );
  });
}

export function currentMediaFilm(): MediaFilm {
  return { kind: FILM_KIND, version: FILM_VERSION, ...writtenParts(MEDIA_FILM_PARTS) } as MediaFilm;
}

export function parsedFilmSound(data: RawFilm): SavedSound | null | undefined {
  return data.sound === undefined ? undefined : parsedSound(data.sound);
}

export function applyMediaFilm(data: RawFilm, sound: SavedSound | undefined): void {
  restoreTrackLayout(data.tracks);
  applyMedia(data.media);
  if (sound) applySound(sound);
  loadAnimateText(data.text);
  applyMusic(data.music);
  tidySoundRowsOfOlderFilm();
}

export function filmNameFrom(title: string): string {
  const safe = title.trim().replace(UNSAFE_NAME, '-');
  return `${safe === '' || safe === UNTITLED ? FALLBACK_NAME : safe} film${FILM_FILE_EXTENSION}`;
}
