import type { EaseName } from '../legacy/cutting-room/model/keyframe-eases';
import {
  keyframeIndexNear,
  keyframesOf,
  withKeyframeAt,
  withKeyframeEase,
  withoutKeyframeAt,
} from '../legacy/cutting-room/model/piece-keyframes';
import { clampPlacement, type Placement } from '../legacy/cutting-room/placement/placement';
import { updateVideoClip, type VideoClip } from '../video-clips';
import { asPiece, motionOf } from './clip-piece';

const MS_PER_SECOND = 1000;

function keysFrom(clip: VideoClip, piece: { readonly keyframes?: VideoClip['keyframes'] }): VideoClip {
  const keys = keyframesOf(piece);
  return { ...clip, keyframes: keys.length > 0 ? keys : undefined };
}

export function placeClip(id: string, placement: Placement, localS: number): void {
  updateVideoClip(id, (clip) => {
    const clamped = clampPlacement(placement);
    if (keyframesOf(clip).length === 0) return { ...clip, placement: clamped };
    const motion = motionOf(clip, localS);
    return keysFrom(
      clip,
      withKeyframeAt(asPiece(clip), localS * MS_PER_SECOND, {
        ...motion,
        placement: clamped,
      }),
    );
  });
}

export function onKeyframe(clip: VideoClip, localS: number): boolean {
  return keyframeIndexNear(asPiece(clip), localS * MS_PER_SECOND) >= 0;
}

export function toggleKeyframe(id: string, localS: number): void {
  updateVideoClip(id, (clip) => {
    const piece = asPiece(clip);
    const localMs = localS * MS_PER_SECOND;
    if (keyframeIndexNear(piece, localMs) >= 0) return keysFrom(clip, withoutKeyframeAt(piece, localMs));
    return keysFrom(clip, withKeyframeAt(piece, localMs, motionOf(clip, localS)));
  });
}

export function easeKeyframe(id: string, localS: number, ease: EaseName): void {
  updateVideoClip(id, (clip) => keysFrom(clip, withKeyframeEase(asPiece(clip), localS * MS_PER_SECOND, ease)));
}

export function clearMotion(id: string): void {
  updateVideoClip(id, (clip) => ({
    ...clip,
    placement: undefined,
    keyframes: undefined,
    opacity: undefined,
  }));
}
