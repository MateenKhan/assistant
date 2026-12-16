import { clampPlacement, NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { readPlacement } from '../placement/saved-placement';
import { DEFAULT_EASE, easedShare, isEaseName, type EaseName } from './keyframe-eases';

export type PieceKeyframe = { readonly atMs: number; readonly placement: Placement; readonly opacity: number; readonly ease?: EaseName };

export type PieceMotion = { readonly keyframes?: readonly PieceKeyframe[]; readonly opacity?: number };

export type MotionAt = { readonly placement: Placement; readonly opacity: number };

export type MotionScratch = { scalePercent: number; x: number; y: number; rotationDegrees: number; opacity: number };

type TimedPiece = PieceMotion & ({ readonly kind: 'take'; readonly inMs: number; readonly speed: number } | { readonly kind: 'title' | 'still' | 'camera' }) & { readonly placement?: Placement };

export const FULL_OPACITY = 1;
export const NO_OPACITY = 0;
export const KEYFRAME_REACH_MS = 40;
const NO_KEYFRAMES: readonly PieceKeyframe[] = Object.freeze([]);

export function opacityWithin(value: number): number {
  return Number.isFinite(value) ? Math.min(FULL_OPACITY, Math.max(NO_OPACITY, value)) : FULL_OPACITY;
}

export function opacityOf(piece: PieceMotion): number {
  return piece.opacity ?? FULL_OPACITY;
}

export function keyframesOf(piece: PieceMotion): readonly PieceKeyframe[] {
  return piece.keyframes ?? NO_KEYFRAMES;
}

export function keyTimeOf(piece: TimedPiece, localMs: number): number {
  return piece.kind === 'take' ? piece.inMs + localMs * piece.speed : localMs;
}

export function localMsOfKey(piece: TimedPiece, atMs: number): number {
  return piece.kind === 'take' ? (atMs - piece.inMs) / piece.speed : atMs;
}

function copyInto(out: MotionScratch, key: PieceKeyframe): MotionScratch {
  out.scalePercent = key.placement.scalePercent;
  out.x = key.placement.x;
  out.y = key.placement.y;
  out.rotationDegrees = key.placement.rotationDegrees;
  out.opacity = key.opacity;
  return out;
}

function lastAtOrBefore(keys: readonly PieceKeyframe[], atMs: number): number {
  let low = 0;
  let high = keys.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (keys[middle].atMs <= atMs) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

export function blendInto(out: MotionScratch, keys: readonly PieceKeyframe[], atMs: number): MotionScratch {
  const before = lastAtOrBefore(keys, atMs);
  if (before < 0) return copyInto(out, keys[0]);
  if (before >= keys.length - 1) return copyInto(out, keys[keys.length - 1]);
  const from = keys[before];
  const to = keys[before + 1];
  const share = easedShare(from.ease, (atMs - from.atMs) / (to.atMs - from.atMs));
  out.scalePercent = between(from.placement.scalePercent, to.placement.scalePercent, share);
  out.x = between(from.placement.x, to.placement.x, share);
  out.y = between(from.placement.y, to.placement.y, share);
  out.rotationDegrees = between(from.placement.rotationDegrees, to.placement.rotationDegrees, share);
  out.opacity = between(from.opacity, to.opacity, share);
  return out;
}

export function newMotionScratch(): MotionScratch {
  return { ...NEUTRAL_PLACEMENT, opacity: FULL_OPACITY };
}

export function pieceMotionAt(piece: TimedPiece, localMs: number): MotionAt {
  const keys = keyframesOf(piece);
  if (keys.length === 0) return { placement: piece.placement ?? NEUTRAL_PLACEMENT, opacity: opacityOf(piece) };
  const { opacity, ...placement } = blendInto(newMotionScratch(), keys, keyTimeOf(piece, localMs));
  return { placement, opacity };
}

export function keyframeIndexNear(piece: TimedPiece, localMs: number): number {
  const keys = keyframesOf(piece);
  let best = -1;
  let bestGap = KEYFRAME_REACH_MS;
  keys.forEach((key, index) => {
    const gap = Math.abs(localMsOfKey(piece, key.atMs) - localMs);
    if (gap <= bestGap) {
      best = index;
      bestGap = gap;
    }
  });
  return best;
}

function withKeys<T extends TimedPiece>(piece: T, keys: readonly PieceKeyframe[]): T {
  const { keyframes: _keyframes, ...rest } = piece;
  return (keys.length === 0 ? rest : { ...rest, keyframes: keys }) as T;
}

export function withKeyframeAt<T extends TimedPiece>(piece: T, localMs: number, motion: MotionAt): T {
  const keys = keyframesOf(piece);
  const near = keyframeIndexNear(piece, localMs);
  const atMs = near >= 0 ? keys[near].atMs : keyTimeOf(piece, localMs);
  const ease = near >= 0 ? keys[near].ease : undefined;
  const key: PieceKeyframe = { atMs, placement: clampPlacement(motion.placement), opacity: opacityWithin(motion.opacity), ...(ease ? { ease } : {}) };
  const others = keys.filter((_, index) => index !== near);
  return withKeys(piece, [...others, key].sort((one, other) => one.atMs - other.atMs));
}

export function easeOfKeyframeAt(piece: TimedPiece, localMs: number): EaseName | null {
  const near = keyframeIndexNear(piece, localMs);
  return near < 0 ? null : keyframesOf(piece)[near].ease ?? DEFAULT_EASE;
}

export function withKeyframeEase<T extends TimedPiece>(piece: T, localMs: number, ease: EaseName): T {
  const near = keyframeIndexNear(piece, localMs);
  if (near < 0) return piece;
  return withKeys(piece, keyframesOf(piece).map((key, index) => (index === near ? { ...key, ease } : key)));
}

export function withoutKeyframeAt<T extends TimedPiece>(piece: T, localMs: number): T {
  const near = keyframeIndexNear(piece, localMs);
  return near < 0 ? piece : withKeys(piece, keyframesOf(piece).filter((_, index) => index !== near));
}

export function withKeyframesShifted<T extends TimedPiece>(piece: T, byMs: number): T {
  const keys = keyframesOf(piece);
  if (piece.kind === 'take' || keys.length === 0 || byMs === 0) return piece;
  return withKeys(piece, keys.map((key) => ({ ...key, atMs: key.atMs + byMs })));
}

export function keyframeLocalTimes(piece: TimedPiece, lengthMs: number): number[] {
  return keyframesOf(piece)
    .map((key) => localMsOfKey(piece, key.atMs))
    .filter((localMs) => localMs >= 0 && localMs <= lengthMs);
}

function readKeyframe(saved: unknown): PieceKeyframe[] {
  if (typeof saved !== 'object' || saved === null) return [];
  const record = saved as Record<string, unknown>;
  const { atMs, opacity, placement, ease } = record;
  if (typeof atMs !== 'number' || !Number.isFinite(atMs) || typeof opacity !== 'number') return [];
  return [{ atMs, placement: readPlacement(placement), opacity: opacityWithin(opacity), ...(isEaseName(ease) ? { ease } : {}) }];
}

export function restoredMotion<T extends TimedPiece>(piece: T): T {
  if (!('keyframes' in piece) && !('opacity' in piece)) return piece;
  const record = piece as Record<string, unknown>;
  const { opacity: _opacity, keyframes: _keyframes, ...rest } = piece;
  const keys = Array.isArray(record.keyframes) ? record.keyframes.flatMap(readKeyframe).sort((one, other) => one.atMs - other.atMs) : [];
  const opacity = typeof record.opacity === 'number' ? opacityWithin(record.opacity) : FULL_OPACITY;
  return { ...rest, ...(opacity === FULL_OPACITY ? {} : { opacity }), ...(keys.length > 0 ? { keyframes: keys } : {}) } as T;
}
