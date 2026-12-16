import { expectNoCaseLeft } from '../unhandled-case';
/* keep: measured and rejected: His 2026-09-01 ruling: a tap or a resting thumb never hides chrome. Distance decides, not his literal 300 ms -- a time gate misses a fast flick and hides on a still hold. The tap half is asserted by nothing since dd0fe09. */
export const GESTURE_SLOP_PX = 8;

export const GESTURE_SUSTAINED_SLOP_PX = 3;

export const GESTURE_DWELL_MS = 300;

export type GestureRegion = 'joystick' | 'canvas';

export interface GesturePointer {
  readonly id: number;
  readonly downX: number;
  readonly downY: number;
  readonly downAt: number;
  readonly x: number;
  readonly y: number;
}

export interface GestureState {
  readonly pointers: readonly GesturePointer[];
  readonly manipulating: boolean;
  readonly region: GestureRegion | null;
}

export const INITIAL_GESTURE_STATE: GestureState = {
  pointers: [],
  manipulating: false,
  region: null,
};

export type GestureEvent =
  | { type: 'pointerdown'; id: number; x: number; y: number; t: number; region: GestureRegion }
  | { type: 'pointermove'; id: number; x: number; y: number; t: number }
  | { type: 'pointerup'; id: number; t: number }
  | { type: 'pointercancel'; id: number; t: number }
  | { type: 'interrupt' };

function distance(dx: number, dy: number): number {
  return Math.hypot(dx, dy);
}

function pointerMoved(p: GesturePointer, t: number): boolean {
  const d = distance(p.x - p.downX, p.y - p.downY);
  if (d > GESTURE_SLOP_PX) return true;
  const held = t - p.downAt;
  return held >= GESTURE_DWELL_MS && d > GESTURE_SUSTAINED_SLOP_PX;
}

function evaluate(pointers: readonly GesturePointer[], t: number): boolean {
  if (pointers.length >= 2) return true;
  const [only] = pointers;
  return only ? pointerMoved(only, t) : false;
}

export function gestureReducer(state: GestureState, event: GestureEvent): GestureState {
  switch (event.type) {
    case 'pointerdown': {
      const wasEmpty = state.pointers.length === 0;
      const pointers = [
        ...state.pointers.filter((p) => p.id !== event.id),
        { id: event.id, downX: event.x, downY: event.y, downAt: event.t, x: event.x, y: event.y },
      ];
      return {
        pointers,
        manipulating: state.manipulating || evaluate(pointers, event.t),
        region: wasEmpty ? event.region : state.region,
      };
    }
    case 'pointermove': {
      if (!state.pointers.some((p) => p.id === event.id)) return state;
      const pointers = state.pointers.map((p) => (p.id === event.id ? { ...p, x: event.x, y: event.y } : p));
      return {
        ...state,
        pointers,
        manipulating: state.manipulating || evaluate(pointers, event.t),
      };
    }
    case 'pointerup':
    case 'pointercancel': {
      const pointers = state.pointers.filter((p) => p.id !== event.id);
      if (pointers.length === 0) return INITIAL_GESTURE_STATE;
      return { ...state, pointers };
    }
    case 'interrupt':
      return INITIAL_GESTURE_STATE;
    default:
      expectNoCaseLeft(event);
      return state;
  }
}
