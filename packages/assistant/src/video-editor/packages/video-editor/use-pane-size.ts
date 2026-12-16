import { type KeyboardEvent, type PointerEvent, type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { keyOf } from '../../cutting-room/storage/storage-keys';

export type PaneAxis = 'x' | 'y';

export type PaneSizeOptions = {
  readonly storageKey: string;
  readonly cssVar: string;
  readonly initialPx: number;
  readonly minPx: number;
  readonly reservePx: number;
  readonly minShare?: number;
  readonly maxShare?: number;
  readonly axis: PaneAxis;
  readonly grows: 1 | -1;
  readonly host: RefObject<HTMLElement>;
  readonly fitPx?: () => number | null;
  readonly fitWatch?: () => Element | null;
};

export type PaneHandle = {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  readonly onDoubleClick: () => void;
};

const KEY_STEP_PX = 16;
const KEY_GROWS: Readonly<Record<string, 1 | -1>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

function hasStored(key: string): boolean {
  try {
    return localStorage.getItem(keyOf(key)) !== null;
  } catch {
    return false;
  }
}

function readStored(key: string, fallback: number): number {
  try {
    const stored = Number(localStorage.getItem(keyOf(key)));
    return Number.isFinite(stored) && stored > 0 ? stored : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, px: number): void {
  try {
    localStorage.setItem(keyOf(key), String(Math.round(px)));
  } catch {
    return;
  }
}

function hostLength(host: HTMLElement | null, axis: PaneAxis): number {
  if (!host) return Number.POSITIVE_INFINITY;
  return axis === 'x' ? host.clientWidth : host.clientHeight;
}

export function usePaneSize(options: PaneSizeOptions): readonly [number, PaneHandle] {
  const { storageKey, cssVar, initialPx, minPx, reservePx, minShare = 0, maxShare = 1, axis, grows, host, fitPx, fitWatch } = options;
  const [sizePx, setSizePx] = useState(() => readStored(storageKey, initialPx));
  const live = useRef(sizePx);
  live.current = sizePx;

  const clamp = useCallback(
    (px: number) => {
      const length = hostLength(host.current, axis);
      const most = Math.min(length - reservePx, length * maxShare);
      return Math.round(Math.max(minPx, length * minShare, Math.min(px, most)));
    },
    [axis, host, minPx, reservePx, minShare, maxShare],
  );

  const commit = useCallback(
    (px: number) => {
      setSizePx(px);
      store(storageKey, px);
    },
    [storageKey],
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      const handle = event.currentTarget;
      const startPointer = axis === 'x' ? event.clientX : event.clientY;
      const startPx = live.current;
      let nextPx = startPx;
      handle.setPointerCapture(event.pointerId);
      handle.dataset.dragging = 'true';
      const onMove = (move: globalThis.PointerEvent): void => {
        const pointer = axis === 'x' ? move.clientX : move.clientY;
        nextPx = clamp(startPx + grows * (pointer - startPointer));
        host.current?.style.setProperty(cssVar, `${nextPx}px`);
      };
      const onEnd = (): void => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        delete handle.dataset.dragging;
        commit(nextPx);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onEnd);
      handle.addEventListener('pointercancel', onEnd);
      event.preventDefault();
    },
    [axis, clamp, commit, cssVar, grows, host],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const direction = KEY_GROWS[event.key];
      if (direction === undefined) return;
      event.preventDefault();
      commit(clamp(live.current + grows * direction * KEY_STEP_PX));
    },
    [clamp, commit, grows],
  );

  const fit = useCallback(() => {
    const wanted = fitPx?.();
    if (wanted !== null && wanted !== undefined) setSizePx(clamp(wanted));
  }, [clamp, fitPx]);

  useLayoutEffect(() => {
    if (hasStored(storageKey)) return undefined;
    fit();
    const watched = fitWatch?.();
    if (!watched || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      if (!hasStored(storageKey)) fit();
    });
    observer.observe(watched);
    return () => observer.disconnect();
  }, [fit, fitWatch, storageKey]);

  const onDoubleClick = useCallback(() => {
    const wanted = fitPx?.();
    if (wanted !== null && wanted !== undefined) commit(clamp(wanted));
  }, [clamp, commit, fitPx]);

  return [sizePx, { onPointerDown, onKeyDown, onDoubleClick }] as const;
}
