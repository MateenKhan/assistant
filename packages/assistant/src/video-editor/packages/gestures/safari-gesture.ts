import type { GestureChange, Point } from './gesture-types';

export const SAFARI_GESTURE_EVENTS = ['gesturestart', 'gesturechange', 'gestureend'] as const;
const RADIANS_PER_DEGREE = Math.PI / 180;

export interface SafariGestureLike {
  readonly scale: number;
  readonly rotation: number;
  readonly clientX: number;
  readonly clientY: number;
}

export function safariGestureChange(start: Point, event: SafariGestureLike): GestureChange {
  const scale = Number.isFinite(event.scale) && event.scale > 0 ? event.scale : 1;
  const degrees = Number.isFinite(event.rotation) ? event.rotation : 0;
  return {
    pivotX: start.x,
    pivotY: start.y,
    scale,
    turn: degrees * RADIANS_PER_DEGREE,
    moveX: Number.isFinite(event.clientX) ? event.clientX - start.x : 0,
    moveY: Number.isFinite(event.clientY) ? event.clientY - start.y : 0,
  };
}
