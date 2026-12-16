import { create } from 'zustand';
import type { PieceEffects } from '../cutting-room/model/piece-effects';
import type { PieceKeyframe } from '../cutting-room/model/piece-keyframes';
import type { Speed } from '../cutting-room/model/timeline';
import type { Placement } from '../cutting-room/placement/placement';
import type { FitMode } from '../cutting-room/plain/framing';
import { trackKeep } from '../cutting-room/storage/media-keeps';
import { freeMediaLink, makeMediaLink } from '../cutting-room/storage/media-links';
import type { ClipMask } from './media/mask-model';

const MS_PER_SECOND = 1000;
const FULL_VOLUME = 1;
const NORMAL_SPEED: Speed = 1;

export type VideoClipKind = 'video' | 'photo';

export type VideoClip = {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly startS: number;
  readonly seconds: number;
  readonly kind?: VideoClipKind;
  readonly sourceMs?: number;
  readonly inMs?: number;
  readonly outMs?: number;
  readonly speed?: Speed;
  readonly volume?: number;
  readonly muted?: boolean;
  readonly reversed?: boolean;
  readonly effects?: PieceEffects;
  readonly placement?: Placement;
  readonly keyframes?: readonly PieceKeyframe[];
  readonly opacity?: number;
  readonly fit?: FitMode;
  readonly recorded?: boolean;
  readonly takeId?: string;
  readonly mediaId?: string;
  readonly crop?: CropShares;
  readonly mask?: ClipMask;
  readonly missing?: ClipMissing;
  readonly slot?: number;
};

export type ClipMissing = 'loading' | 'absent' | 'slot';

export function emptySlots(clips: readonly VideoClip[]): number {
  return clips.filter((clip) => clip.missing === 'slot').length;
}

export function slotsEmptyMessage(count: number): string {
  const slots = count === 1 ? '1 slot is' : `${count} slots are`;
  return `${slots} still empty. Tap each numbered slot on the Video lane to put your own clip in, then make the video.`;
}

export function isPlayable(clip: VideoClip): boolean {
  return clip.missing === undefined && clip.url !== '';
}

export type CropShares = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

type VideoClipsState = {
  readonly clips: readonly VideoClip[];
  readonly selectedId: string | null;
  readonly previewId: string | null;
};

export const useVideoClips = create<VideoClipsState>(() => ({
  clips: [],
  selectedId: null,
  previewId: null,
}));

let nextId = 0;

function newClipId(): string {
  nextId += 1;
  return `video-${Date.now().toString(36)}-${nextId}`;
}

export function clipsEndMs(clips: readonly VideoClip[]): number {
  return clips.reduce((end, clip) => Math.max(end, (clip.startS + clip.seconds) * MS_PER_SECOND), 0);
}

export function kindOf(clip: VideoClip): VideoClipKind {
  return clip.kind ?? 'video';
}

export function inMsOf(clip: VideoClip): number {
  return clip.inMs ?? 0;
}

export function outMsOf(clip: VideoClip): number {
  return clip.outMs ?? clip.sourceMs ?? clip.seconds * MS_PER_SECOND;
}

export function sourceMsOf(clip: VideoClip): number {
  return clip.sourceMs ?? outMsOf(clip);
}

export function speedOf(clip: VideoClip): Speed {
  return clip.speed ?? NORMAL_SPEED;
}

export function volumeOf(clip: VideoClip): number {
  return clip.volume ?? FULL_VOLUME;
}

function shownSeconds(clip: VideoClip): number {
  if (kindOf(clip) === 'photo') return clip.seconds;
  return (outMsOf(clip) - inMsOf(clip)) / speedOf(clip) / MS_PER_SECOND;
}

export function appendClip(
  url: string,
  name: string,
  kind: VideoClipKind,
  durationMs: number,
  startS?: number,
  takeId?: string,
): VideoClip {
  const { clips } = useVideoClips.getState();
  const clip: VideoClip = {
    id: newClipId(),
    ...(takeId ? { takeId } : {}),
    name,
    url,
    kind,
    startS: startS ?? clipsEndMs(clips) / MS_PER_SECOND,
    seconds: durationMs / MS_PER_SECOND,
    sourceMs: durationMs,
    inMs: 0,
    outMs: durationMs,
  };
  useVideoClips.setState({ clips: [...clips, clip], selectedId: clip.id });
  return clip;
}

export function addVideoClip(blob: Blob, name: string, durationMs: number): VideoClip {
  const clip = appendClip(makeMediaLink(blob), name, 'video', durationMs);
  useVideoClips.setState((state) => ({
    clips: state.clips.map((each) => (each.id === clip.id ? { ...each, recorded: true } : each)),
    previewId: clip.id,
  }));
  void trackKeep(
    import('./media/media-takes')
      .then(({ keepMedia }) => keepMedia(blob, name, 'video'))
      .then((takeId) => {
        if (takeId) updateVideoClip(clip.id, (same) => ({ ...same, takeId }));
      }),
  ).catch(() => undefined);
  return clip;
}

export function selectVideoClip(id: string | null): void {
  useVideoClips.setState({ selectedId: id });
}

export function closeTakePreview(): void {
  useVideoClips.setState({ previewId: null });
}

export function updateVideoClip(id: string, change: (clip: VideoClip) => VideoClip): void {
  useVideoClips.setState((state) => ({
    clips: state.clips.map((clip) => {
      if (clip.id !== id) return clip;
      const next = change(clip);
      return { ...next, seconds: shownSeconds(next) };
    }),
  }));
}

export function removeVideoClip(id: string): void {
  const { clips, selectedId, previewId } = useVideoClips.getState();
  const gone = clips.find((clip) => clip.id === id);
  const rest = clips.filter((clip) => clip.id !== id);
  if (gone?.url && !rest.some((clip) => clip.url === gone.url)) freeMediaLink(gone.url);
  useVideoClips.setState({
    clips: rest,
    selectedId: selectedId === id ? null : selectedId,
    previewId: previewId === id ? null : previewId,
  });
}

export function splitVideoClip(id: string, atS: number): string | null {
  const { clips } = useVideoClips.getState();
  const clip = clips.find((each) => each.id === id);
  if (!clip) return null;
  const localS = atS - clip.startS;
  if (localS <= 0 || localS >= clip.seconds) return null;
  const rest: VideoClip = {
    ...clip,
    id: newClipId(),
    startS: atS,
    keyframes: undefined,
  };
  let first: VideoClip;
  let second: VideoClip;
  if (kindOf(clip) === 'photo') {
    first = { ...clip, seconds: localS };
    second = { ...rest, seconds: clip.seconds - localS };
  } else {
    const cutMs = localS * speedOf(clip) * MS_PER_SECOND;
    const firstFromIn = !clip.reversed;
    const cutAt = firstFromIn ? inMsOf(clip) + cutMs : outMsOf(clip) - cutMs;
    first = firstFromIn ? { ...clip, outMs: cutAt } : { ...clip, inMs: cutAt };
    second = firstFromIn ? { ...rest, inMs: cutAt } : { ...rest, outMs: cutAt };
    first = { ...first, seconds: shownSeconds(first) };
    second = { ...second, seconds: shownSeconds(second) };
  }
  useVideoClips.setState({
    clips: clips.flatMap((each) => (each.id === id ? [first, second] : [each])),
    selectedId: second.id,
  });
  return second.id;
}

export function clipAt(clips: readonly VideoClip[], seconds: number): VideoClip | null {
  return clips.find((clip) => seconds >= clip.startS && seconds < clip.startS + clip.seconds) ?? null;
}

export function lengthWithClips(cameraMs: number): number {
  return Math.max(cameraMs, clipsEndMs(useVideoClips.getState().clips));
}
