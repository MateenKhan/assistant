import { applyMediaFilm, currentMediaFilm, filmNameFrom, isFilmRecord, parsedFilmSound } from '../animate/film-media';
import { useAnimateMedia } from '../animate/media/media-store';
import { useAnimateAudio } from '../animate/rows/audio-store';
import { useSoundSettings } from '../animate/sound/sound-settings';
import { useTracks } from '../animate/tracks/track-store';
import { useVideoClips } from '../animate/video-clips';
import { downloadBlob } from '../export/capture/download';
import { useComposer } from '../packages/composer';
import { useAnimateText } from '../packages/text';
import type { FilmCodec } from '../packages/video-editor';

const NO_TITLE = '';
const FILM_FILE_TYPE = 'application/json';

function applyVideoFilm(data: unknown): boolean {
  if (!isFilmRecord(data)) return false;
  const sound = parsedFilmSound(data);
  if (sound === null) return false;
  applyMediaFilm(data, sound);
  return true;
}

function saveFilmFile(text: string, fileName: string): void {
  downloadBlob(new Blob([text], { type: FILM_FILE_TYPE }), fileName);
}

export const VIDEO_FILM: FilmCodec = {
  current: currentMediaFilm,
  apply: applyVideoFilm,
  open: (data) => Promise.resolve(applyVideoFilm(data)),
  fileName: () => filmNameFrom(NO_TITLE),
  saveFile: saveFilmFile,
  watch: (changed) => [
    useVideoClips.subscribe((state, previous) => {
      if (state.clips !== previous.clips) changed();
    }),
    useAnimateMedia.subscribe((state, previous) => {
      if (state.shape !== previous.shape) changed();
    }),
    useAnimateAudio.subscribe((state, previous) => {
      if (state.clips !== previous.clips) changed();
    }),
    useSoundSettings.subscribe(changed),
    useComposer.subscribe((state, previous) => {
      if (state.tracks !== previous.tracks) changed();
    }),
    useAnimateText.subscribe((state, previous) => {
      if (state.textTracks !== previous.textTracks) changed();
    }),
    useTracks.subscribe(changed),
  ],
};
