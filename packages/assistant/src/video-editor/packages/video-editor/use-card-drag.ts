import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { timelineSecondsAt } from '../timeline';
import type { AnimateDraggable } from './tool-row';

const LONG_PRESS_MS = 350;
const MOVE_SLOP_PX = 10;

export type CardGhost = {
  readonly item: AnimateDraggable;
  readonly x: number;
  readonly y: number;
};

type Press = {
  readonly item: AnimateDraggable;
  readonly pointerId: number;
  readonly element: HTMLElement;
  readonly startX: number;
  readonly startY: number;
  timer: ReturnType<typeof setTimeout> | null;
  lifted: boolean;
};

export function useCardDrag(onPlaced: () => void): {
  readonly ghost: CardGhost | null;
  readonly pressHandlers: (item: AnimateDraggable) => {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
  };
  readonly swallowClick: () => boolean;
} {
  const press = useRef<Press | null>(null);
  const dropped = useRef(false);
  const [ghost, setGhost] = useState<CardGhost | null>(null);
  const lifted = ghost !== null;
  useEffect(() => {
    if (!lifted) return undefined;
    const holdStill = (event: TouchEvent): void => event.preventDefault();
    window.addEventListener('touchmove', holdStill, { passive: false });
    return () => window.removeEventListener('touchmove', holdStill);
  }, [lifted]);
  const clear = (): void => {
    const now = press.current;
    if (now?.timer) clearTimeout(now.timer);
    press.current = null;
    setGhost(null);
  };
  const pressHandlers = (item: AnimateDraggable) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      dropped.current = false;
      const element = event.currentTarget;
      const pointerId = event.pointerId;
      const x = event.clientX;
      const y = event.clientY;
      const next: Press = {
        item,
        pointerId,
        element,
        startX: x,
        startY: y,
        timer: null,
        lifted: false,
      };
      next.timer = setTimeout(() => {
        next.timer = null;
        next.lifted = true;
        element.setPointerCapture(pointerId);
        setGhost({ item, x, y });
      }, LONG_PRESS_MS);
      press.current = next;
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const now = press.current;
      if (!now || now.pointerId !== event.pointerId) return;
      if (now.lifted) {
        setGhost({ item: now.item, x: event.clientX, y: event.clientY });
        return;
      }
      if (Math.hypot(event.clientX - now.startX, event.clientY - now.startY) > MOVE_SLOP_PX) clear();
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      const now = press.current;
      if (!now || now.pointerId !== event.pointerId) return;
      if (now.lifted) {
        dropped.current = true;
        const seconds = timelineSecondsAt(event.clientX);
        if (seconds !== null) {
          now.item.placeAt(Math.max(0, seconds));
          onPlaced();
        }
      }
      clear();
    },
    onPointerCancel: clear,
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => event.preventDefault(),
  });
  const swallowClick = (): boolean => {
    const was = dropped.current;
    dropped.current = false;
    return was;
  };
  return { ghost, pressHandlers, swallowClick };
}
