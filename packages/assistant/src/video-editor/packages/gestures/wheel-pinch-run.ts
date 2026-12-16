import { composeChanges } from './compose-changes';
import type { GestureUpdate } from './gesture-session';
import { type GestureChange, NO_CHANGE } from './gesture-types';
import { type WheelLike, wheelPinchChange } from './wheel-pinch';

export interface WheelPinchRun {
  readonly active: boolean;
  feed(event: WheelLike): readonly GestureUpdate[];
  finish(): GestureUpdate | null;
}

export function createWheelPinchRun(): WheelPinchRun {
  let total: GestureChange | null = null;
  const update = (phase: GestureUpdate['phase'], change: GestureChange): GestureUpdate => ({
    phase,
    change,
    pointerCount: 0,
    point: { x: change.pivotX, y: change.pivotY },
  });
  return {
    get active() {
      return total !== null;
    },
    feed(event) {
      const started = total === null;
      const before = total ?? { ...NO_CHANGE, pivotX: event.clientX, pivotY: event.clientY };
      total = composeChanges(before, wheelPinchChange(event));
      return started ? [update('start', before), update('change', total)] : [update('change', total)];
    },
    finish() {
      const ended = total;
      total = null;
      return ended ? update('end', ended) : null;
    },
  };
}
