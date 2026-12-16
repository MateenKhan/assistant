import type { Point } from './gesture-types';

export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pinchScale(startA: Point, startB: Point, nowA: Point, nowB: Point): number {
  const before = distanceBetween(startA, startB);
  if (before <= 0) return 1;
  return distanceBetween(nowA, nowB) / before;
}
