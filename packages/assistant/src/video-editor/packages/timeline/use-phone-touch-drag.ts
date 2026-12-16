import { type RefObject, useEffect, useRef } from 'react';
import { LANE_HEADER_PX } from './timeline-size';
import { type DragAxis, edgeFollowPxPerSecond, fingerSeconds, lockAxis, verticalScrollTop } from './touch-drag-axis';

const MS_PER_SECOND = 1000;

type PhoneDrag = {
  pointerId: number;
  axis: DragAxis;
  startX: number;
  startY: number;
  lastX: number;
  trackLeft: number;
  scrollLeftAtStart: number;
  scrollTopAtStart: number;
  viewLeft: number;
  viewRight: number;
  frame: number;
  frameAtMs: number;
};

export type PhoneTouchDragPorts = {
  readonly trackLeft: () => number | null;
  readonly pxPerSecond: () => number;
  readonly beginScrub: () => void;
  readonly seek: (seconds: number) => void;
  readonly tap: (seconds: number) => void;
};

export type PhoneTouchDrag = {
  readonly down: (pointerId: number, clientX: number, clientY: number, sideways: boolean) => boolean;
  readonly move: (pointerId: number, clientX: number, clientY: number) => boolean;
  readonly up: (pointerId: number, tapped: boolean) => boolean;
  readonly drop: () => void;
};

export function usePhoneTouchDrag(rootRef: RefObject<HTMLElement>, ports: PhoneTouchDragPorts): PhoneTouchDrag {
  const portsRef = useRef(ports);
  portsRef.current = ports;
  const dragRef = useRef<PhoneDrag | null>(null);
  const apiRef = useRef<PhoneTouchDrag | null>(null);

  if (!apiRef.current) {
    const secondsUnder = (now: PhoneDrag, clientX: number, root: HTMLElement): number =>
      fingerSeconds(clientX, now.trackLeft, now.scrollLeftAtStart, root.scrollLeft, portsRef.current.pxPerSecond());

    const stopFollow = (now: PhoneDrag): void => {
      if (now.frame) cancelAnimationFrame(now.frame);
      now.frame = 0;
    };

    const followStep = (atMs: number): void => {
      const now = dragRef.current;
      const root = rootRef.current;
      if (!now || !root) return;
      const speed = edgeFollowPxPerSecond(now.lastX, now.viewLeft, now.viewRight);
      if (speed === 0) {
        now.frame = 0;
        return;
      }
      const elapsedS = now.frameAtMs ? (atMs - now.frameAtMs) / MS_PER_SECOND : 0;
      now.frameAtMs = atMs;
      root.scrollLeft += speed * elapsedS;
      portsRef.current.seek(secondsUnder(now, now.lastX, root));
      now.frame = requestAnimationFrame(followStep);
    };

    const startFollow = (now: PhoneDrag): void => {
      if (now.frame || edgeFollowPxPerSecond(now.lastX, now.viewLeft, now.viewRight) === 0) return;
      now.frameAtMs = 0;
      now.frame = requestAnimationFrame(followStep);
    };

    const scrubAt = (now: PhoneDrag, clientX: number, root: HTMLElement): void => {
      now.lastX = clientX;
      portsRef.current.seek(secondsUnder(now, clientX, root));
      startFollow(now);
    };

    const drop = (): void => {
      const now = dragRef.current;
      dragRef.current = null;
      if (now) stopFollow(now);
    };

    apiRef.current = {
      down: (pointerId, clientX, clientY, sideways) => {
        drop();
        const root = rootRef.current;
        const trackLeft = portsRef.current.trackLeft();
        if (!root || trackLeft === null) return false;
        const box = root.getBoundingClientRect();
        const now: PhoneDrag = {
          pointerId,
          axis: sideways ? 'sideways' : 'undecided',
          startX: clientX,
          startY: clientY,
          lastX: clientX,
          trackLeft,
          scrollLeftAtStart: root.scrollLeft,
          scrollTopAtStart: root.scrollTop,
          viewLeft: box.left + root.clientLeft + LANE_HEADER_PX,
          viewRight: box.left + root.clientLeft + root.clientWidth,
          frame: 0,
          frameAtMs: 0,
        };
        dragRef.current = now;
        if (sideways) {
          portsRef.current.beginScrub();
          scrubAt(now, clientX, root);
        }
        return true;
      },
      move: (pointerId, clientX, clientY) => {
        const now = dragRef.current;
        const root = rootRef.current;
        if (!now || now.pointerId !== pointerId || !root) return false;
        const before = now.axis;
        now.axis = lockAxis(before, clientX - now.startX, clientY - now.startY);
        if (now.axis === 'sideways') {
          if (before === 'undecided') portsRef.current.beginScrub();
          scrubAt(now, clientX, root);
        } else if (now.axis === 'vertical') {
          root.scrollTop = verticalScrollTop(now.scrollTopAtStart, now.startY, clientY);
        }
        return true;
      },
      up: (pointerId, tapped) => {
        const now = dragRef.current;
        const root = rootRef.current;
        if (!now || now.pointerId !== pointerId) return false;
        drop();
        if (tapped && now.axis === 'undecided' && root) portsRef.current.tap(secondsUnder(now, now.startX, root));
        return true;
      },
      drop,
    };
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const hold = (event: TouchEvent): void => {
      if (dragRef.current && event.cancelable) event.preventDefault();
    };
    root.addEventListener('touchmove', hold, { passive: false });
    return () => {
      root.removeEventListener('touchmove', hold);
      apiRef.current?.drop();
    };
  }, [rootRef]);

  return apiRef.current;
}
