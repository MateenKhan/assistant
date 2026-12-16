import { audioGainAt, clipAt, clipDurationMs, cutTimesMs, sourceMsAt, type AudioClip, type Clip, type Edit, type PlacedClip } from './timeline';
import { audioItemEndMs, placedEndMs } from './placed-items';
import { MAIN_AUDIO_TRACK_ID, MAIN_VIDEO_TRACK_ID } from './tracks';
import type { Look } from '../look/look';
import type { Placement } from '../placement/placement';
import type { TextItem } from '../text/text-item';
import { effectsOf, lookOf } from './piece-dressing';
import { pieceMotionAt } from './piece-keyframes';
import type { PieceEffects } from './piece-effects';
import { textEndMs, type TextPiece } from './text-piece';
import { isTrackOff } from './track-switches';
import { transitionMomentAt, type TransitionMoment } from './transitions';
import { withEventLook } from '../event-kinds/event-look';

export type PictureOnScreen = {
  readonly trackId: string;
  readonly clip: Clip;
  readonly localMs: number;
  readonly sourceMs: number | null;
  readonly look: Look;
  readonly placement: Placement;
  readonly opacity: number;
  readonly effects: PieceEffects;
};

export type TextOnScreen = { readonly trackId: string; readonly item: TextPiece; readonly content: TextItem; readonly placement: Placement; readonly localMs: number };

export type SoundAtTime = { readonly trackId: string; readonly clip: AudioClip; readonly gain: number };

export type BlendOnScreen = { readonly kind: string; readonly progress: number; readonly lengthMs: number; readonly fromId: string; readonly toId: string };

export type FilmAtTime = { readonly pictures: readonly PictureOnScreen[]; readonly texts: readonly TextOnScreen[]; readonly sounds: readonly SoundAtTime[]; readonly blend?: BlendOnScreen };

type StartIndex<T> = { readonly items: readonly T[]; readonly starts: Float64Array; readonly ends: Float64Array; readonly reach: Float64Array };

const cutIndexes = new WeakMap<readonly Clip[], number[]>();
const startIndexes = new WeakMap<readonly object[], StartIndex<unknown>>();

function cutsOf(clips: readonly Clip[]): number[] {
  const known = cutIndexes.get(clips);
  if (known) return known;
  const cuts = cutTimesMs(clips);
  cutIndexes.set(clips, cuts);
  return cuts;
}

function startIndexOf<T extends { readonly startMs: number }>(items: readonly T[], endOf: (item: T) => number): StartIndex<T> {
  const known = startIndexes.get(items);
  if (known) return known as StartIndex<T>;
  const sorted = [...items].sort((a, b) => a.startMs - b.startMs);
  const starts = new Float64Array(sorted.length);
  const ends = new Float64Array(sorted.length);
  const reach = new Float64Array(sorted.length);
  sorted.forEach((item, index) => {
    starts[index] = item.startMs;
    ends[index] = endOf(item);
    reach[index] = Math.max(ends[index], index > 0 ? reach[index - 1] : ends[index]);
  });
  const index: StartIndex<T> = { items: sorted, starts, ends, reach };
  startIndexes.set(items, index);
  return index;
}

function lastStartingBy(starts: Float64Array, timeMs: number): number {
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (starts[middle] <= timeMs) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

function coveringAt<T>(index: StartIndex<T>, timeMs: number): T[] {
  const found: T[] = [];
  for (let at = lastStartingBy(index.starts, timeMs); at >= 0 && index.reach[at] > timeMs; at -= 1) if (index.ends[at] > timeMs) found.push(index.items[at]);
  return found.reverse();
}

export function picture(trackId: string, clip: Clip, localMs: number, sourceMs: number | null = clip.kind === 'take' ? sourceMsAt(clip, localMs) : null): PictureOnScreen {
  const { placement, opacity } = pieceMotionAt(clip, localMs);
  return { trackId, clip, localMs, sourceMs, look: lookOf(clip), placement, opacity, effects: effectsOf(clip) };
}

function heldSourceMs(clip: Clip, localMs: number): number | null {
  if (clip.kind !== 'take') return null;
  return Math.min(Math.max(clip.inMs + localMs * clip.speed, 0), clip.sourceMs);
}

function sidePicture(clip: Clip, localMs: number): PictureOnScreen {
  return picture(MAIN_VIDEO_TRACK_ID, clip, Math.min(Math.max(localMs, 0), clipDurationMs(clip)), heldSourceMs(clip, localMs));
}

export function blendPictures(clips: readonly Clip[], moment: TransitionMoment): [PictureOnScreen, PictureOnScreen] {
  const { index } = moment.live;
  return [sidePicture(clips[index], moment.fromLocalMs), sidePicture(clips[index + 1], moment.toLocalMs)];
}

function blendOf(moment: TransitionMoment): BlendOnScreen {
  const { kind, lengthMs, fromId, toId } = moment.live;
  return { kind, progress: moment.progress, lengthMs, fromId, toId };
}

function soundsOn(trackId: string, items: readonly AudioClip[], timeMs: number): SoundAtTime[] {
  return coveringAt(startIndexOf(items, audioItemEndMs), timeMs).map((clip) => ({ trackId, clip, gain: audioGainAt(clip, timeMs) }));
}

export function filmAt(edit: Edit, timeMs: number): FilmAtTime {
  const pictures: PictureOnScreen[] = [];
  const mainOn = !isTrackOff(edit, MAIN_VIDEO_TRACK_ID);
  const moment = mainOn ? transitionMomentAt(edit, timeMs) : null;
  const main = mainOn && !moment ? clipAt(cutsOf(edit.clips), timeMs) : null;
  if (moment) pictures.push(...blendPictures(edit.clips, moment));
  if (main) pictures.push(picture(MAIN_VIDEO_TRACK_ID, edit.clips[main.index], main.localMs));
  for (const track of edit.videoLayers) {
    if (isTrackOff(edit, track.id)) continue;
    for (const item of coveringAt(startIndexOf<PlacedClip>(track.items, placedEndMs), timeMs)) pictures.push(picture(track.id, item, timeMs - item.startMs));
  }
  const sounds = isTrackOff(edit, MAIN_AUDIO_TRACK_ID) ? [] : soundsOn(MAIN_AUDIO_TRACK_ID, edit.audio, timeMs);
  for (const track of edit.audioLayers) if (!isTrackOff(edit, track.id)) sounds.push(...soundsOn(track.id, track.items, timeMs));
  const texts: TextOnScreen[] = [];
  for (const track of edit.textTracks) {
    if (isTrackOff(edit, track.id)) continue;
    for (const item of coveringAt(startIndexOf(track.items, textEndMs), timeMs)) texts.push({ trackId: track.id, item, content: item.content, placement: item.placement, localMs: timeMs - item.startMs });
  }
  withEventLook(pictures, edit.eventLooks, timeMs);
  return moment ? { pictures, texts, sounds, blend: blendOf(moment) } : { pictures, texts, sounds };
}
