import type { GestureChange } from './gesture-types';

export const WHEEL_PINCH_SENSITIVITY_PER_PX = 0.01;
export const WHEEL_NOTCH_SCALE = 1.1;
export const WHEEL_NOTCH_MIN_PX = 40;
export const WHEEL_LINE_HEIGHT_PX = 16;
export const WHEEL_PAGE_HEIGHT_PX = 800;
const DELTA_MODE_LINE = 1;
const DELTA_MODE_PAGE = 2;

export interface WheelLike {
  readonly ctrlKey: boolean;
  readonly deltaY: number;
  readonly deltaMode?: number;
  readonly clientX: number;
  readonly clientY: number;
}

export function isWheelPinch(event: Pick<WheelLike, 'ctrlKey'>): boolean {
  return event.ctrlKey;
}

export function wheelDeltaPx(deltaY: number, deltaMode = 0): number {
  if (deltaMode === DELTA_MODE_LINE) return deltaY * WHEEL_LINE_HEIGHT_PX;
  if (deltaMode === DELTA_MODE_PAGE) return deltaY * WHEEL_PAGE_HEIGHT_PX;
  return deltaY;
}

export function wheelPinchScale(deltaY: number, deltaMode = 0, sensitivityPerPx = WHEEL_PINCH_SENSITIVITY_PER_PX): number {
  const px = wheelDeltaPx(deltaY, deltaMode);
  if (Math.abs(px) >= WHEEL_NOTCH_MIN_PX) return px < 0 ? WHEEL_NOTCH_SCALE : 1 / WHEEL_NOTCH_SCALE;
  return Math.exp(-px * sensitivityPerPx);
}

export function wheelPinchChange(event: WheelLike): GestureChange {
  return {
    moveX: 0,
    moveY: 0,
    turn: 0,
    scale: wheelPinchScale(event.deltaY, event.deltaMode),
    pivotX: event.clientX,
    pivotY: event.clientY,
  };
}
