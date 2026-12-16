import type { Point } from './gesture-types';

const HALF = 0.5;

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) * HALF, y: (a.y + b.y) * HALF };
}
