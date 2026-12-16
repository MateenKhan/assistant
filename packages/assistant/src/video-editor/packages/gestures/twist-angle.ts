import type { Point } from './gesture-types';

const FULL_TURN_RADIANS = 2 * Math.PI;

export function angleBetween(a: Point, b: Point): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function shortestTurn(from: number, to: number): number {
  const raw = (to - from) % FULL_TURN_RADIANS;
  if (raw > Math.PI) return raw - FULL_TURN_RADIANS;
  if (raw < -Math.PI) return raw + FULL_TURN_RADIANS;
  return raw;
}

export interface TwistTracker {
  readonly lastAngle: number;
  readonly total: number;
}

export function startTwist(a: Point, b: Point): TwistTracker {
  return { lastAngle: angleBetween(a, b), total: 0 };
}

export function advanceTwist(tracker: TwistTracker, a: Point, b: Point): TwistTracker {
  const angle = angleBetween(a, b);
  return { lastAngle: angle, total: tracker.total + shortestTurn(tracker.lastAngle, angle) };
}
