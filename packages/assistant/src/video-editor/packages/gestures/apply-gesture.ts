import type { GestureChange, Placement, Point } from './gesture-types';

export interface ScaleLimits {
  readonly minScale?: number;
  readonly maxScale?: number;
}

export function clampScale(scale: number, limits: ScaleLimits = {}): number {
  const low = limits.minScale ?? 0;
  const high = limits.maxScale ?? Number.POSITIVE_INFINITY;
  return Math.min(high, Math.max(low, scale));
}

export function transformPoint(point: Point, change: GestureChange): Point {
  const cos = Math.cos(change.turn) * change.scale;
  const sin = Math.sin(change.turn) * change.scale;
  const dx = point.x - change.pivotX;
  const dy = point.y - change.pivotY;
  return {
    x: change.pivotX + cos * dx - sin * dy + change.moveX,
    y: change.pivotY + sin * dx + cos * dy + change.moveY,
  };
}

export function applyGesture(start: Placement, change: GestureChange, limits: ScaleLimits = {}): Placement {
  const scale = start.scale > 0 ? clampScale(start.scale * change.scale, limits) : start.scale;
  const effective = start.scale > 0 ? { ...change, scale: scale / start.scale } : change;
  const centre = transformPoint(start, effective);
  return { x: centre.x, y: centre.y, scale, rotation: start.rotation + change.turn };
}
