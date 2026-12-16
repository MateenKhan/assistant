import type { Point } from './gesture-types';

export const DRAG_SLOP_PX = 6;

export function passedSlop(start: Point, now: Point, slopPx: number = DRAG_SLOP_PX): boolean {
  return Math.hypot(now.x - start.x, now.y - start.y) > slopPx;
}

export function dragOffset(start: Point, now: Point): Point {
  return { x: now.x - start.x, y: now.y - start.y };
}
