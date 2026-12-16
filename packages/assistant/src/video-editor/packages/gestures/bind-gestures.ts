import { createGestureSession, type GestureSessionOptions, type GestureUpdate } from './gesture-session';
import { type GestureChange, NO_CHANGE, type Point } from './gesture-types';
import { SAFARI_GESTURE_EVENTS, type SafariGestureLike, safariGestureChange } from './safari-gesture';
import { isWheelPinch } from './wheel-pinch';
import { createWheelPinchRun } from './wheel-pinch-run';

export const WHEEL_PINCH_IDLE_MS = 400;
const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const;

export interface GestureCallbacks {
  readonly onStart?: (update: GestureUpdate) => void;
  readonly onChange?: (update: GestureUpdate) => void;
  readonly onEnd?: (update: GestureUpdate) => void;
  readonly onCancel?: (update: GestureUpdate) => void;
  readonly onTap?: (update: GestureUpdate) => void;
}

export interface BindGestureOptions extends GestureSessionOptions {
  readonly wheel?: boolean;
  readonly safari?: boolean;
}

type Emit = (update: GestureUpdate) => void;

export function bindGestures(element: HTMLElement, callbacks: GestureCallbacks, options: BindGestureOptions = {}): () => void {
  const session = createGestureSession(options);
  const handlers: Record<GestureUpdate['phase'], Emit | undefined> = {
    start: callbacks.onStart,
    change: callbacks.onChange,
    end: callbacks.onEnd,
    cancel: callbacks.onCancel,
    tap: callbacks.onTap,
  };
  const emit: Emit = (update) => handlers[update.phase]?.(update);
  const deliver = (update: GestureUpdate | null): void => {
    if (update) emit(update);
  };

  const onPointer = (event: Event): void => {
    const pointer = event as PointerEvent;
    const sample = { pointerId: pointer.pointerId, x: pointer.clientX, y: pointer.clientY };
    if (pointer.type === 'pointerdown') {
      if (pointer.button > 0) return;
      element.setPointerCapture?.(pointer.pointerId);
      deliver(session.down(sample));
    } else if (pointer.type === 'pointermove') deliver(session.move(sample));
    else if (pointer.type === 'pointerup') deliver(session.up(pointer.pointerId));
    else deliver(session.cancel(pointer.pointerId));
  };

  const wheelRun = createWheelPinchRun();
  let wheelTimer: ReturnType<typeof setTimeout> | null = null;
  const finishWheel = (): void => {
    wheelTimer = null;
    deliver(wheelRun.finish());
  };
  const onWheel = (event: Event): void => {
    const wheel = event as WheelEvent;
    if (!isWheelPinch(wheel) || session.pointerCount > 0) return;
    wheel.preventDefault();
    for (const update of wheelRun.feed(wheel)) emit(update);
    if (wheelTimer) clearTimeout(wheelTimer);
    wheelTimer = setTimeout(finishWheel, WHEEL_PINCH_IDLE_MS);
  };

  let safariStart: Point | null = null;
  let safariLatest: GestureChange = NO_CHANGE;
  const onSafari = (event: Event): void => {
    const gesture = event as Event & SafariGestureLike;
    event.preventDefault();
    if (event.type === 'gesturestart') {
      if (session.pointerCount > 0) return;
      safariStart = { x: gesture.clientX, y: gesture.clientY };
      safariLatest = { ...NO_CHANGE, pivotX: safariStart.x, pivotY: safariStart.y };
      emit({ phase: 'start', change: safariLatest, pointerCount: 0, point: safariStart });
      return;
    }
    if (!safariStart) return;
    if (event.type === 'gesturechange') {
      safariLatest = safariGestureChange(safariStart, gesture);
      emit({ phase: 'change', change: safariLatest, pointerCount: 0, point: safariStart });
      return;
    }
    emit({ phase: 'end', change: safariLatest, pointerCount: 0, point: safariStart });
    safariStart = null;
  };

  for (const name of POINTER_EVENTS) element.addEventListener(name, onPointer);
  if (options.wheel !== false) element.addEventListener('wheel', onWheel, { passive: false });
  if (options.safari !== false) for (const name of SAFARI_GESTURE_EVENTS) element.addEventListener(name, onSafari);

  return () => {
    for (const name of POINTER_EVENTS) element.removeEventListener(name, onPointer);
    element.removeEventListener('wheel', onWheel);
    for (const name of SAFARI_GESTURE_EVENTS) element.removeEventListener(name, onSafari);
    if (wheelTimer) clearTimeout(wheelTimer);
    wheelTimer = null;
    wheelRun.finish();
  };
}
