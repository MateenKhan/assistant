import { FADE_MS, NO_FADE_MS, withFadesFitted, type AudioClip } from './timeline';

type SavedAudio = Omit<AudioClip, 'fadeInMs' | 'fadeOutMs'> & {
  readonly fadeInMs?: unknown;
  readonly fadeOutMs?: unknown;
  readonly fadeIn?: unknown;
  readonly fadeOut?: unknown;
};

function savedFadeMs(length: unknown, flag: unknown): number {
  if (typeof length === 'number' && Number.isFinite(length)) return length;
  return flag === true ? FADE_MS : NO_FADE_MS;
}

export function savedAudioClip(saved: SavedAudio): AudioClip {
  const { fadeIn, fadeOut, fadeInMs, fadeOutMs, ...rest } = saved;
  return withFadesFitted({ ...rest, fadeInMs: savedFadeMs(fadeInMs, fadeIn), fadeOutMs: savedFadeMs(fadeOutMs, fadeOut) });
}
