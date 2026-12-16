import { type PointerEvent, type RefObject, useCallback, useState } from 'react';
import { keyOf } from '../../cutting-room/storage/storage-keys';

const SPLIT_KEY = 'animate-phone-pads-lanes';
const TAP_SLOP_PX = 8;
const LEAST_PADS_PX = 96;

export type PadsSplit = {
  readonly lanesPx: number | null;
  readonly onGrabberDown: (event: PointerEvent<HTMLElement>) => void;
  readonly toggle: () => void;
};

function storedLanesPx(): number | null {
  const raw = localStorage.getItem(keyOf(SPLIT_KEY));
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function usePadsSplit(lanes: RefObject<HTMLElement>, pads: () => Element | null): PadsSplit {
  const [lanesPx, setLanesPx] = useState<number | null>(storedLanesPx);

  const keep = useCallback((next: number | null) => {
    setLanesPx(next);
    if (next === null) localStorage.removeItem(keyOf(SPLIT_KEY));
    else localStorage.setItem(keyOf(SPLIT_KEY), String(Math.round(next)));
  }, []);

  const toggle = useCallback(() => keep(lanesPx === 0 ? null : 0), [keep, lanesPx]);

  const onGrabberDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const element = lanes.current;
      if (event.button !== 0 || !element) return;
      const target = event.currentTarget;
      const startY = event.clientY;
      const startPx = element.getBoundingClientRect().height;
      const spare = (pads()?.getBoundingClientRect().height ?? 0) - LEAST_PADS_PX;
      const mostPx = startPx + Math.max(0, spare);
      const before = { height: element.style.height, sized: element.dataset.sized };
      let nowPx = startPx;
      let moved = false;
      target.setPointerCapture(event.pointerId);
      const move = (next: globalThis.PointerEvent): void => {
        const dy = next.clientY - startY;
        if (!moved && Math.abs(dy) < TAP_SLOP_PX) return;
        moved = true;
        nowPx = Math.min(mostPx, Math.max(0, startPx - dy));
        element.style.height = `${nowPx}px`;
        element.dataset.sized = 'true';
      };
      const end = (last: globalThis.PointerEvent): void => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', end);
        target.removeEventListener('pointercancel', end);
        if (last.type !== 'pointercancel' && moved) {
          keep(nowPx);
          return;
        }
        element.style.height = before.height;
        if (before.sized === undefined) delete element.dataset.sized;
        else element.dataset.sized = before.sized;
        if (last.type !== 'pointercancel') toggle();
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', end);
      target.addEventListener('pointercancel', end);
    },
    [lanes, pads, keep, toggle],
  );

  return { lanesPx, onGrabberDown, toggle };
}
