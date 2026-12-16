import type { ImportedKey, ImportedMotion } from '../../packages/preset-import/import-model';
import { localMsOf } from '../../packages/preset-import/motion-body';
import { keyframesOf, withKeyframeAt, withKeyframeEase } from '../legacy/cutting-room/model/piece-keyframes';
import { NEUTRAL_PLACEMENT, type Placement } from '../legacy/cutting-room/placement/placement';
import type { VideoClip } from '../video-clips';
import { asPiece } from './clip-piece';
import { filmFrameSize } from './film-frame';

const MS_PER_SECOND = 1000;

function placementOf(key: ImportedKey, base: Placement, frame: { readonly width: number; readonly height: number }): Placement {
  const short = Math.min(frame.width, frame.height);
  return {
    scalePercent: key.scalePercent ?? base.scalePercent,
    x: key.xShare === undefined ? base.x : (key.xShare * frame.width) / short,
    y: key.yShare === undefined ? base.y : (key.yShare * frame.height) / short,
    rotationDegrees: key.rotationDegrees ?? base.rotationDegrees,
  };
}

/** The clip with the preset's motion as its keyframes, replacing any it had. Times follow the preset's anchor. */
export function withPresetMotion(clip: VideoClip, motion: ImportedMotion): VideoClip {
  const clipMs = clip.seconds * MS_PER_SECOND;
  const base = clip.placement ?? NEUTRAL_PLACEMENT;
  const frame = filmFrameSize();
  let piece = asPiece({ ...clip, keyframes: undefined });
  for (const key of motion.keys) {
    const localMs = localMsOf(motion, key, clipMs);
    piece = withKeyframeAt(piece, localMs, { placement: placementOf(key, base, frame), opacity: key.opacity ?? 1 });
    piece = withKeyframeEase(piece, localMs, key.ease);
  }
  const keyframes = keyframesOf(piece);
  return { ...clip, keyframes: keyframes.length > 0 ? keyframes : undefined };
}
