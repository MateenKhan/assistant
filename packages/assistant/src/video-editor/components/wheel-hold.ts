import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef } from 'react';
import { type FollowedPress, followTouchPress } from '../ui/touch-tap';

const WHEEL_SELECTOR = '.sc-roller';
export const WHEEL_HELD_ATTRIBUTE = 'data-wheel-held';
const FIELD_ROOT_SELECTOR = '.sc-root';
const PRIMARY_BUTTON = 0;
const PRIMARY_BUTTON_DOWN = 1;

type WheelHold = {
  ref: RefObject<HTMLDivElement>;
  holdFingerOnWheel: (event: ReactPointerEvent<HTMLDivElement>) => boolean;
};

function focusFieldOf(wheel: Element): void {
  const input = wheel.closest(FIELD_ROOT_SELECTOR)?.querySelector('input');
  if (!input) return;
  input.focus();
  input.select();
}

export function markWheelTakesPressAtOnce(event: ReactPointerEvent<HTMLDivElement>): void {
  if (!(event.target instanceof Element)) return;
  event.target.closest(WHEEL_SELECTOR)?.setAttribute(WHEEL_HELD_ATTRIBUTE, 'true');
}

export function useWheelHold(): WheelHold {
  const ref = useRef<HTMLDivElement>(null);
  const press = useRef<FollowedPress | null>(null);
  const replaying = useRef(false);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const keepWheelGesture = (event: TouchEvent): void => {
      if (event.cancelable && press.current?.held()) event.preventDefault();
    };
    root.addEventListener('touchmove', keepWheelGesture, { passive: false });
    return () => root.removeEventListener('touchmove', keepWheelGesture);
  }, []);

  const holdFingerOnWheel = useCallback((event: ReactPointerEvent<HTMLDivElement>): boolean => {
    if (replaying.current || !(event.target instanceof Element)) return false;
    const wheel = event.target.closest(WHEEL_SELECTOR);
    if (!wheel) return false;
    event.stopPropagation();
    wheel.removeAttribute(WHEEL_HELD_ATTRIBUTE);
    const { pointerId, pointerType } = event;
    press.current = followTouchPress(event, {
      tap: () => focusFieldOf(wheel),
      hold: (at) => {
        replaying.current = true;
        wheel.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId,
            pointerType,
            isPrimary: true,
            button: PRIMARY_BUTTON,
            buttons: PRIMARY_BUTTON_DOWN,
            clientX: at.clientX,
            clientY: at.clientY,
          }),
        );
        replaying.current = false;
        wheel.setAttribute(WHEEL_HELD_ATTRIBUTE, 'true');
      },
    });
    return true;
  }, []);

  return { ref, holdFingerOnWheel };
}
