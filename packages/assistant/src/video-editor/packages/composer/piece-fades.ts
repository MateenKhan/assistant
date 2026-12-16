import type { ComposerTrack } from './composer-model';

export const NO_FADE_MS = 0;
export const FADE_SHARE_MOST = 0.5;
const FULL_GAIN = 1;
const SILENT_GAIN = 0;

export type FadeEdge = 'in' | 'out';

export type PieceFades = {
  readonly startMs: number;
  readonly endMs: number;
  readonly inMs: number;
  readonly outMs: number;
};

export type FadePoint = { readonly at: number; readonly gain: number };

export function fadeMostMs(lengthMs: number): number {
  return Math.max(NO_FADE_MS, lengthMs * FADE_SHARE_MOST);
}

export function fittedFadeMs(lengthMs: number, fadeMs: number | undefined): number {
  const asked = fadeMs !== undefined && Number.isFinite(fadeMs) ? fadeMs : NO_FADE_MS;
  return Math.min(fadeMostMs(lengthMs), Math.max(NO_FADE_MS, asked));
}

export function fadeInOf(track: ComposerTrack): number {
  return fittedFadeMs(track.lengthMs, track.fadeInMs);
}

export function fadeOutOf(track: ComposerTrack): number {
  return fittedFadeMs(track.lengthMs, track.fadeOutMs);
}

export function withFadeMs(track: ComposerTrack, edge: FadeEdge, fadeMs: number): ComposerTrack {
  const { fadeInMs, fadeOutMs, ...rest } = track;
  const inMs = edge === 'in' ? fittedFadeMs(track.lengthMs, fadeMs) : fittedFadeMs(track.lengthMs, fadeInMs);
  const outMs = edge === 'out' ? fittedFadeMs(track.lengthMs, fadeMs) : fittedFadeMs(track.lengthMs, fadeOutMs);
  return {
    ...rest,
    ...(inMs > NO_FADE_MS ? { fadeInMs: inMs } : {}),
    ...(outMs > NO_FADE_MS ? { fadeOutMs: outMs } : {}),
  };
}

export function withFadesFitted(track: ComposerTrack): ComposerTrack {
  return withFadeMs(track, 'in', fadeInOf(track));
}

export function pieceFades(track: ComposerTrack): PieceFades | null {
  const inMs = fadeInOf(track);
  const outMs = fadeOutOf(track);
  if (inMs <= NO_FADE_MS && outMs <= NO_FADE_MS) return null;
  return { startMs: track.startMs, endMs: track.startMs + track.lengthMs, inMs, outMs };
}

export function fadeGainAt(fades: PieceFades, ms: number): number {
  const rising = fades.inMs > NO_FADE_MS ? (ms - fades.startMs) / fades.inMs : FULL_GAIN;
  const falling = fades.outMs > NO_FADE_MS ? (fades.endMs - ms) / fades.outMs : FULL_GAIN;
  return Math.min(FULL_GAIN, Math.max(SILENT_GAIN, Math.min(rising, falling)));
}

function fadeTurnsMs(fades: PieceFades): number[] {
  const turns: number[] = [];
  if (fades.inMs > NO_FADE_MS) turns.push(fades.startMs + fades.inMs);
  if (fades.outMs > NO_FADE_MS) turns.push(fades.endMs - fades.outMs, fades.endMs);
  return turns;
}

export function noteFadeCurve(fades: PieceFades | null, noteMs: number, timeOf: (ms: number) => number): readonly FadePoint[] | undefined {
  if (!fades) return undefined;
  const onset = fadeGainAt(fades, noteMs);
  const ahead = fadeTurnsMs(fades).filter((ms) => ms > noteMs);
  if (onset >= FULL_GAIN && ahead.length === 0) return undefined;
  return [{ at: timeOf(noteMs), gain: onset }, ...ahead.map((ms) => ({ at: timeOf(ms), gain: fadeGainAt(fades, ms) }))];
}
