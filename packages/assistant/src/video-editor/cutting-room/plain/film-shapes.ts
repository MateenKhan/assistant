import type { Size } from '../placement/placement-geometry';
import { SHORTS_SAFE_SHARES, REELS_SAFE_SHARES, ACTION_SAFE_EDGE_SHARE } from './hyperframes/safe-areas';

export type SafeShares = { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number };

export const SHAPE_IDS = ['original', 'vertical', 'square', 'portrait', 'wide'] as const;
export type ShapeId = (typeof SHAPE_IDS)[number];

export type FilmShape = {
  readonly id: ShapeId;
  readonly name: string;
  readonly size: Size | null;
  readonly fps: number | null;
  readonly longestMs: number | null;
  readonly safe: SafeShares | null;
};

const MS_PER_SECOND = 1000;
const REELS_LONGEST_S = 90;
const SQUARE_LONGEST_S = 600;
const PHONE_RATE_FPS = 30;
const FULL_HD_SHORT_PX = 1080;
const FULL_HD_LONG_PX = 1920;
const PORTRAIT_LONG_PX = 1350;

const EDGE_SAFE: SafeShares = { top: ACTION_SAFE_EDGE_SHARE, bottom: ACTION_SAFE_EDGE_SHARE, left: ACTION_SAFE_EDGE_SHARE, right: ACTION_SAFE_EDGE_SHARE };

function strictest(one: SafeShares, other: SafeShares): SafeShares {
  return { top: Math.max(one.top, other.top), bottom: Math.max(one.bottom, other.bottom), left: Math.max(one.left, other.left), right: Math.max(one.right, other.right) };
}

export const FILM_SHAPES: readonly FilmShape[] = [
  { id: 'original', name: 'Original', size: null, fps: null, longestMs: null, safe: null },
  { id: 'vertical', name: 'Reels, Shorts 9:16', size: { width: FULL_HD_SHORT_PX, height: FULL_HD_LONG_PX }, fps: PHONE_RATE_FPS, longestMs: REELS_LONGEST_S * MS_PER_SECOND, safe: strictest(REELS_SAFE_SHARES, SHORTS_SAFE_SHARES) },
  { id: 'square', name: 'Square 1:1', size: { width: FULL_HD_SHORT_PX, height: FULL_HD_SHORT_PX }, fps: PHONE_RATE_FPS, longestMs: SQUARE_LONGEST_S * MS_PER_SECOND, safe: EDGE_SAFE },
  { id: 'portrait', name: 'Portrait 4:5', size: { width: FULL_HD_SHORT_PX, height: PORTRAIT_LONG_PX }, fps: PHONE_RATE_FPS, longestMs: null, safe: EDGE_SAFE },
  { id: 'wide', name: 'YouTube 16:9', size: { width: FULL_HD_LONG_PX, height: FULL_HD_SHORT_PX }, fps: null, longestMs: null, safe: EDGE_SAFE },
];

const SHAPE_BY_ID: ReadonlyMap<ShapeId, FilmShape> = new Map(FILM_SHAPES.map((shape) => [shape.id, shape]));

export const ORIGINAL_SHAPE: FilmShape = FILM_SHAPES[0];

export function isShapeId(value: unknown): value is ShapeId {
  return typeof value === 'string' && (SHAPE_IDS as readonly string[]).includes(value);
}

export function shapeOf(id: ShapeId | undefined): FilmShape {
  return (id && SHAPE_BY_ID.get(id)) || ORIGINAL_SHAPE;
}

export function restoredShape(saved: unknown): ShapeId | undefined {
  return isShapeId(saved) && saved !== 'original' ? saved : undefined;
}

export function shapedFrame(id: ShapeId | undefined, original: Size): Size {
  return shapeOf(id).size ?? original;
}

export function overLongestMs(id: ShapeId | undefined, filmMs: number): number {
  const longest = shapeOf(id).longestMs;
  return longest === null ? 0 : Math.max(0, filmMs - longest);
}
