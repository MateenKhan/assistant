export const TOUCH_SLOP_PX = 10;
export const TOUCH_HOLD_MS = 150;

type Down = { pointerId: number; clientX: number; clientY: number };
type At = { clientX: number; clientY: number };
type PressHandlers = { tap: () => void; hold?: (at: At) => void };
export type FollowedPress = { held: () => boolean };

export function isFingerPress(event: { pointerType: string }): boolean {
  return event.pointerType !== 'mouse';
}

export function followTouchPress(down: Down, on: PressHandlers): FollowedPress {
  const slopSquared = TOUCH_SLOP_PX * TOUCH_SLOP_PX;
  const at: At = { clientX: down.clientX, clientY: down.clientY };
  let outsideSlop = false;
  let held = false;
  let live = true;
  const timer = on.hold
    ? window.setTimeout(() => {
        if (!live || outsideSlop) return;
        held = true;
        on.hold?.(at);
      }, TOUCH_HOLD_MS)
    : 0;
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== down.pointerId || outsideSlop || held) return;
    at.clientX = event.clientX;
    at.clientY = event.clientY;
    const dx = event.clientX - down.clientX;
    const dy = event.clientY - down.clientY;
    if (dx * dx + dy * dy > slopSquared) outsideSlop = true;
  };
  const stop = (): void => {
    live = false;
    window.clearTimeout(timer);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== down.pointerId) return;
    stop();
    if (!outsideSlop && !held) on.tap();
  };
  const onCancel = (event: PointerEvent): void => {
    if (event.pointerId === down.pointerId) stop();
  };
  window.addEventListener('pointermove', onMove, { capture: true, passive: true });
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  return { held: () => live && held };
}

export function followTouchTap(down: Down, onTap: () => void): void {
  followTouchPress(down, { tap: onTap });
}
