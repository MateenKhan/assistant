import { type MotionAt, pieceMotionAt } from '../legacy/cutting-room/model/piece-keyframes';
import { FULL_VOLUME, type StillClip, stillClip, type TakeClip, takeClip } from '../legacy/cutting-room/model/timeline';
import { inMsOf, kindOf, outMsOf, sourceMsOf, speedOf, type VideoClip, volumeOf } from '../video-clips';

const MS_PER_SECOND = 1000;
const SILENT = 0;

function dressingOf(clip: VideoClip): Pick<TakeClip, 'effects' | 'placement' | 'keyframes' | 'fit' | 'opacity'> {
  return {
    ...(clip.effects && clip.effects.length > 0 ? { effects: clip.effects } : {}),
    ...(clip.placement ? { placement: clip.placement } : {}),
    ...(clip.keyframes && clip.keyframes.length > 0 ? { keyframes: clip.keyframes } : {}),
    ...(clip.opacity !== undefined && clip.opacity < 1 ? { opacity: clip.opacity } : {}),
    ...(clip.fit ? { fit: clip.fit } : {}),
  };
}

export function heardVolume(clip: VideoClip): number {
  return clip.muted ? SILENT : volumeOf(clip);
}

export function asTakeClip(clip: VideoClip, takeId: string, takeMs?: number): TakeClip {
  const sourceMs = Math.min(takeMs ?? sourceMsOf(clip), sourceMsOf(clip));
  return {
    ...takeClip(clip.id, takeId, sourceMs),
    inMs: Math.min(inMsOf(clip), sourceMs),
    outMs: Math.min(outMsOf(clip), sourceMs),
    speed: speedOf(clip),
    volume: heardVolume(clip),
    ...(clip.reversed ? { reversed: true } : {}),
    ...dressingOf(clip),
  };
}

export function asStillClip(clip: VideoClip, takeId: string): StillClip {
  return {
    ...stillClip(clip.id, takeId),
    shownMs: clip.seconds * MS_PER_SECOND,
    ...dressingOf(clip),
  };
}

export function asPiece(clip: VideoClip): TakeClip | StillClip {
  return kindOf(clip) === 'photo' ? asStillClip(clip, clip.id) : asTakeClip(clip, clip.id);
}

export function sourceSecondsAt(clip: VideoClip, localS: number): number {
  const movedMs = localS * MS_PER_SECOND * speedOf(clip);
  const ms = clip.reversed ? Math.max(outMsOf(clip) - movedMs, inMsOf(clip)) : Math.min(inMsOf(clip) + movedMs, outMsOf(clip));
  return ms / MS_PER_SECOND;
}

export function motionOf(clip: VideoClip, localS: number): MotionAt {
  return pieceMotionAt(asPiece(clip), localS * MS_PER_SECOND);
}

export { FULL_VOLUME };
