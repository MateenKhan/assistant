import {
  keyframeIndexNear,
  keyframeLocalTimes,
  keyframesOf,
  type MotionAt,
  withKeyframeAt,
  withKeyframeEase,
  withoutKeyframeAt,
} from '../legacy/cutting-room/model/piece-keyframes';
import { clampPlacement } from '../legacy/cutting-room/placement/placement';
import { updateVideoClip, type VideoClip } from '../video-clips';
import { asPiece, motionOf } from './clip-piece';

/** Edits behind the Transform tab (Premiere's Effect Controls, Motion and Opacity). */

const MS_PER_SECOND = 1000;
const FULL = 1;
/** Two keyframes closer than this are the same one (the editor's keyframe reach, 40 ms). */
const KEY_REACH_S = 0.04;

function withKeys(clip: VideoClip, piece: { readonly keyframes?: VideoClip['keyframes'] }): VideoClip {
  const keys = keyframesOf(piece);
  return { ...clip, keyframes: keys.length > 0 ? keys : undefined };
}

export function animated(clip: VideoClip): boolean {
  return (clip.keyframes?.length ?? 0) > 0;
}

function withMotion(clip: VideoClip, motion: MotionAt, localS: number): VideoClip {
  const placement = clampPlacement(motion.placement);
  const opacity = Math.min(FULL, Math.max(0, motion.opacity));
  // Animated: a change at the play line sets (or adds) a keyframe there, as with Premiere's stopwatch on.
  if (animated(clip)) return withKeys(clip, withKeyframeAt(asPiece(clip), localS * MS_PER_SECOND, { placement, opacity }));
  return { ...clip, placement, opacity: opacity === FULL ? undefined : opacity };
}

/** Sets the clip's position, scale, rotation and opacity at the play line. */
export function setClipMotion(id: string, motion: MotionAt, localS: number): void {
  updateVideoClip(id, (clip) => withMotion(clip, motion, localS));
}

/** The stopwatch: on puts a first keyframe at the play line; off keeps the look at the play line and drops every keyframe. */
export function setAnimating(id: string, on: boolean, localS: number): void {
  updateVideoClip(id, (clip) => {
    const now = motionOf(clip, localS);
    if (on) return animated(clip) ? clip : withKeys(clip, withKeyframeAt(asPiece(clip), localS * MS_PER_SECOND, now));
    return {
      ...clip,
      keyframes: undefined,
      placement: clampPlacement(now.placement),
      opacity: now.opacity === FULL ? undefined : now.opacity,
    };
  });
}

/** Keyframe times inside the clip, in the clip's own seconds, earliest first. */
export function keyTimesOf(clip: VideoClip): number[] {
  return keyframeLocalTimes(asPiece(clip), clip.seconds * MS_PER_SECOND)
    .map((ms) => ms / MS_PER_SECOND)
    .sort((a, b) => a - b);
}

/** Moves the keyframe at `fromS` to `toS`, keeping its values and ease. Nothing happens when no keyframe is there. */
export function moveKeyframe(id: string, fromS: number, toS: number): void {
  updateVideoClip(id, (clip) => {
    const piece = asPiece(clip);
    const index = keyframeIndexNear(piece, fromS * MS_PER_SECOND);
    if (index < 0) return clip;
    const key = keyframesOf(piece)[index];
    const target = Math.min(clip.seconds, Math.max(0, toS)) * MS_PER_SECOND;
    let moved = withoutKeyframeAt(piece, fromS * MS_PER_SECOND);
    moved = withKeyframeAt(moved, target, { placement: key.placement, opacity: key.opacity });
    if (key.ease) moved = withKeyframeEase(moved, target, key.ease);
    return withKeys(clip, moved);
  });
}

/** The nearest keyframe before or after `localS`, in clip seconds, or null. */
export function neighbourKey(clip: VideoClip, localS: number, direction: 1 | -1): number | null {
  const reach = KEY_REACH_S;
  const times = keyTimesOf(clip);
  const found = direction > 0 ? times.find((time) => time > localS + reach) : [...times].reverse().find((time) => time < localS - reach);
  return found ?? null;
}
