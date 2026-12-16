import type { BeatPattern } from '../beatmaker/beat-pattern';
import type { BeatEdits } from '../beats/beat-marks';
import type { Equaliser } from '../equaliser/equaliser';
import type { EventLooks } from '../event-kinds/event-look';
import type { AdjustmentSpan } from '../export/adjustment-spans';
import type { ListedEvent } from '../host/event-list';
import type { ShapeId } from '../plain/film-shapes';
import type { PieceFraming } from '../plain/framing';
import type { PieceDressing } from './piece-dressing';
import type { TextTrack } from './text-piece';
import type { Transition } from './transition-types';

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const;
export type Speed = (typeof SPEEDS)[number];

export const MIN_CLIP_MS = 200;
export const TITLE_DEFAULT_MS = 3000;
export const STILL_DEFAULT_MS = 3000;
export const SHOWN_MIN_MS = 500;
export const SHOWN_MAX_MS = 30_000;
export const FADE_MS = 1000;
export const NO_FADE_MS = 0;
export const FADE_SHARE_MAX = 0.5;
export const FULL_VOLUME = 1;

export type TakeClip = {
  readonly kind: 'take';
  readonly id: string;
  readonly takeId: string;
  readonly sourceMs: number;
  readonly inMs: number;
  readonly outMs: number;
  readonly speed: Speed;
  readonly volume: number;
  readonly beats?: BeatEdits;
  readonly equaliser?: Equaliser;
} & PieceDressing &
  PieceFraming;

export type TitleClip = { readonly kind: 'title'; readonly id: string; readonly text: string; readonly shownMs: number } & PieceDressing;

export type StillClip = { readonly kind: 'still'; readonly id: string; readonly takeId: string; readonly shownMs: number } & PieceDressing &
  PieceFraming;

export type CameraClip = {
  readonly kind: 'camera';
  readonly id: string;
  readonly moveMs: number;
  readonly inMs: number;
  readonly shownMs: number;
} & PieceDressing &
  PieceFraming;

export type Clip = TakeClip | TitleClip | StillClip | CameraClip;

export type AudioClip = {
  readonly kind: 'audio';
  readonly id: string;
  readonly fileId: string;
  readonly name: string;
  readonly sourceMs: number;
  readonly inMs: number;
  readonly outMs: number;
  readonly startMs: number;
  readonly volume: number;
  readonly fadeInMs: number;
  readonly fadeOutMs: number;
  readonly beats?: BeatEdits;
  readonly beatmaker?: BeatPattern;
  readonly equaliser?: Equaliser;
  readonly sourceId?: string;
};

export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type Corner = (typeof CORNERS)[number];

export type Logo = { readonly fileId: string; readonly name: string; readonly corner: Corner; readonly widthShare: number };

export type PlacedClip = Clip & { readonly startMs: number };

export type VideoTrack = { readonly id: string; readonly items: readonly PlacedClip[] };

export type AudioTrack = { readonly id: string; readonly items: readonly AudioClip[] };

export type Edit = {
  readonly clips: readonly Clip[];
  readonly logo: Logo | null;
  readonly audio: readonly AudioClip[];
  readonly seen: readonly string[];
  readonly videoLayers: readonly VideoTrack[];
  readonly audioLayers: readonly AudioTrack[];
  readonly textTracks: readonly TextTrack[];
  readonly switchedOff?: readonly string[];
  readonly transitions?: readonly Transition[];
  readonly shape?: ShapeId;
  /** A frame of the film's own size (Custom); it wins over the shape. */
  readonly frame?: { readonly width: number; readonly height: number };
  readonly evenLoudness?: boolean;
  readonly eventList?: readonly ListedEvent[];
  readonly eventLooks?: EventLooks;
  /** Adjustment layers: colour and effects over everything on screen while each lasts. */
  readonly adjustments?: readonly AdjustmentSpan[];
  readonly film?: unknown;
};

export const EMPTY_EDIT: Edit = { clips: [], logo: null, audio: [], seen: [], videoLayers: [], audioLayers: [], textTracks: [] };

export function clipDurationMs(clip: Clip): number {
  if (clip.kind === 'take') return (clip.outMs - clip.inMs) / clip.speed;
  return clip.shownMs;
}

export function cutTimesMs(clips: readonly Clip[]): number[] {
  const times = [0];
  for (const clip of clips) times.push(times[times.length - 1] + clipDurationMs(clip));
  return times;
}

export function totalDurationMs(clips: readonly Clip[]): number {
  const times = cutTimesMs(clips);
  return times[times.length - 1];
}

export type ClipPlace = { readonly index: number; readonly localMs: number };

export function clipAt(cuts: readonly number[], timeMs: number): ClipPlace | null {
  const count = cuts.length - 1;
  if (count <= 0 || timeMs < 0 || timeMs >= cuts[count]) return null;
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (cuts[middle] <= timeMs) low = middle;
    else high = middle - 1;
  }
  return { index: low, localMs: timeMs - cuts[low] };
}

export const REVERSED_END_INSET_MS = 1;

export function sourceMsAt(clip: TakeClip, localMs: number): number {
  if (clip.reversed) return Math.max(clip.outMs - REVERSED_END_INSET_MS - localMs * clip.speed, clip.inMs);
  return Math.min(clip.inMs + localMs * clip.speed, clip.outMs);
}

export function clampTo(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

export function trimIn(clip: TakeClip, inMs: number): TakeClip {
  const highest = Math.max(0, clip.outMs - MIN_CLIP_MS);
  return { ...clip, inMs: clampTo(inMs, 0, highest) };
}

export function trimOut(clip: TakeClip, outMs: number): TakeClip {
  const lowest = Math.min(clip.sourceMs, clip.inMs + MIN_CLIP_MS);
  return { ...clip, outMs: clampTo(outMs, lowest, clip.sourceMs) };
}

export function shownFor(ms: number): number {
  return clampTo(ms, SHOWN_MIN_MS, SHOWN_MAX_MS);
}

export type Edge = 'start' | 'end';

export function trimClipBy(clip: Clip, edge: Edge, deltaMs: number): Clip {
  if (clip.kind === 'take') {
    if (edge === 'start') return trimIn(clip, clip.inMs + deltaMs * clip.speed);
    return trimOut(clip, clip.outMs + deltaMs * clip.speed);
  }
  if (clip.kind === 'camera') return trimCameraBy(clip, edge, deltaMs);
  return { ...clip, shownMs: shownFor(clip.shownMs + (edge === 'start' ? -deltaMs : deltaMs)) };
}

export function moveClip(clips: readonly Clip[], from: number, to: number): Clip[] {
  const next = [...clips];
  if (from < 0 || from >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(clampTo(to, 0, next.length), 0, moved);
  return next;
}

export function replaceClip(edit: Edit, clip: Clip): Edit {
  return { ...edit, clips: edit.clips.map((each) => (each.id === clip.id ? clip : each)) };
}

export function removeClip(edit: Edit, id: string): Edit {
  return { ...edit, clips: edit.clips.filter((clip) => clip.id !== id), audio: edit.audio.filter((clip) => clip.id !== id) };
}

export function splitClip(edit: Edit, id: string, localMs: number, newId: string): Edit {
  const index = edit.clips.findIndex((clip) => clip.id === id);
  if (index < 0) return edit;
  const clip = edit.clips[index];
  const length = clipDurationMs(clip);
  const room = clip.kind === 'take' ? MIN_CLIP_MS / clip.speed : SHOWN_MIN_MS;
  if (localMs < room || length - localMs < room) return edit;
  let parts: [Clip, Clip];
  if (clip.kind === 'take') {
    const at = sourceMsAt(clip, localMs);
    parts = clip.reversed
      ? [
          { ...clip, inMs: at },
          { ...clip, id: newId, outMs: at },
        ]
      : [
          { ...clip, outMs: at },
          { ...clip, id: newId, inMs: at },
        ];
  } else if (clip.kind === 'camera') {
    parts = [
      { ...clip, shownMs: localMs },
      { ...clip, id: newId, inMs: clip.inMs + localMs, shownMs: length - localMs },
    ];
  } else {
    parts = [
      { ...clip, shownMs: localMs },
      { ...clip, id: newId, shownMs: length - localMs },
    ];
  }
  const clips = [...edit.clips];
  clips.splice(index, 1, ...parts);
  return { ...edit, clips };
}

export function duplicateClip(edit: Edit, id: string, newId: string): Edit {
  const index = edit.clips.findIndex((clip) => clip.id === id);
  if (index >= 0) {
    const clips = [...edit.clips];
    clips.splice(index + 1, 0, { ...edit.clips[index], id: newId });
    return { ...edit, clips };
  }
  const sound = edit.audio.find((clip) => clip.id === id);
  if (!sound) return edit;
  return { ...edit, audio: [...edit.audio, { ...sound, id: newId, startMs: sound.startMs + audioDurationMs(sound) }] };
}

export function takeClip(id: string, takeId: string, sourceMs: number): TakeClip {
  return { kind: 'take', id, takeId, sourceMs, inMs: 0, outMs: sourceMs, speed: 1, volume: FULL_VOLUME };
}

export function titleClip(id: string, text: string): TitleClip {
  return { kind: 'title', id, text, shownMs: TITLE_DEFAULT_MS };
}

export function stillClip(id: string, takeId: string): StillClip {
  return { kind: 'still', id, takeId, shownMs: STILL_DEFAULT_MS };
}

export function isSpeed(value: number): value is Speed {
  return (SPEEDS as readonly number[]).includes(value);
}

export function audioClip(id: string, fileId: string, name: string, sourceMs: number, startMs: number): AudioClip {
  return {
    kind: 'audio',
    id,
    fileId,
    name,
    sourceMs,
    inMs: 0,
    outMs: sourceMs,
    startMs,
    volume: FULL_VOLUME,
    fadeInMs: NO_FADE_MS,
    fadeOutMs: NO_FADE_MS,
  };
}

export function audioDurationMs(clip: AudioClip): number {
  return clip.outMs - clip.inMs;
}

export function audioEndMs(audio: readonly AudioClip[]): number {
  return audio.reduce((end, clip) => Math.max(end, clip.startMs + audioDurationMs(clip)), 0);
}

export function moveAudio(clip: AudioClip, startMs: number): AudioClip {
  return { ...clip, startMs: Math.max(0, startMs) };
}

export function trimAudioBy(clip: AudioClip, edge: Edge, deltaMs: number): AudioClip {
  if (edge === 'end') return withFadesFitted({ ...clip, outMs: clampTo(clip.outMs + deltaMs, clip.inMs + MIN_CLIP_MS, clip.sourceMs) });
  const lowest = Math.max(-clip.inMs, -clip.startMs);
  const highest = clip.outMs - MIN_CLIP_MS - clip.inMs;
  const shift = clampTo(deltaMs, lowest, highest);
  return withFadesFitted({ ...clip, inMs: clip.inMs + shift, startMs: clip.startMs + shift });
}

export function replaceAudio(edit: Edit, clip: AudioClip): Edit {
  return { ...edit, audio: edit.audio.map((each) => (each.id === clip.id ? clip : each)) };
}

export function fadeLimitMs(clip: AudioClip): number {
  return Math.max(NO_FADE_MS, audioDurationMs(clip) * FADE_SHARE_MAX);
}

export function fittedFadeMs(clip: AudioClip, fadeMs: number): number {
  return clampTo(Number.isFinite(fadeMs) ? fadeMs : NO_FADE_MS, NO_FADE_MS, fadeLimitMs(clip));
}

export function withFadesFitted(clip: AudioClip): AudioClip {
  const fadeInMs = fittedFadeMs(clip, clip.fadeInMs);
  const fadeOutMs = fittedFadeMs(clip, clip.fadeOutMs);
  if (fadeInMs === clip.fadeInMs && fadeOutMs === clip.fadeOutMs) return clip;
  return { ...clip, fadeInMs, fadeOutMs };
}

export function audioGainAt(clip: AudioClip, timelineMs: number): number {
  const local = timelineMs - clip.startMs;
  const length = audioDurationMs(clip);
  if (local < 0 || local >= length) return 0;
  const fadeIn = fittedFadeMs(clip, clip.fadeInMs);
  const fadeOut = fittedFadeMs(clip, clip.fadeOutMs);
  const left = length - local;
  if (fadeIn > 0 && local < fadeIn) return (clip.volume * local) / fadeIn;
  if (fadeOut > 0 && left < fadeOut) return (clip.volume * left) / fadeOut;
  return clip.volume;
}

export function filmEndMs(edit: Edit): number {
  return totalDurationMs(edit.clips);
}

export function hasTake<T extends Clip>(clip: T): clip is Extract<T, { readonly takeId: string }> {
  return clip.kind === 'take' || clip.kind === 'still';
}

export function cameraClip(id: string, moveMs: number): CameraClip {
  const length = Math.max(moveMs, MIN_CLIP_MS);
  return { kind: 'camera', id, moveMs: length, inMs: 0, shownMs: length };
}

export function withCameraLength(clip: CameraClip, moveMs: number): CameraClip {
  const length = Math.max(moveMs, MIN_CLIP_MS);
  if (length === clip.moveMs) return clip;
  const inMs = Math.min(clip.inMs, Math.max(0, length - MIN_CLIP_MS));
  const wasWhole = clip.inMs + clip.shownMs >= clip.moveMs;
  const shownMs = wasWhole ? length - inMs : Math.min(clip.shownMs, length - inMs);
  return { ...clip, moveMs: length, inMs, shownMs };
}

export function trimCameraBy(clip: CameraClip, edge: Edge, deltaMs: number): CameraClip {
  const endMs = clip.inMs + clip.shownMs;
  if (edge === 'start') {
    const inMs = clampTo(clip.inMs + deltaMs, 0, endMs - MIN_CLIP_MS);
    return { ...clip, inMs, shownMs: endMs - inMs };
  }
  return { ...clip, shownMs: clampTo(clip.shownMs + deltaMs, MIN_CLIP_MS, clip.moveMs - clip.inMs) };
}
