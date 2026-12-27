import { type KeyboardEvent, type PointerEvent, type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react';

export type PaneAxis = 'x' | 'y';

export type PaneSizeOptions = {
  readonly storageKey: string;
  readonly cssVar: string;
  readonly initialPx: number;
  readonly minPx: number;
  readonly maxPx?: number;
  readonly expandedPx?: number;
  readonly onCommit?: () => void;
  readonly viewport?: boolean;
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
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function readStored(key: string, fallback: number): number {
  try {
    const stored = Number(localStorage.getItem(key));
    return Number.isFinite(stored) && stored > 0 ? stored : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, px: number): void {
  try {
    localStorage.setItem(key, String(Math.round(px)));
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
  const { maxPx = Infinity, expandedPx, onCommit, viewport = false } = options;
  const [sizePx, setSizePx] = useState(() => readStored(storageKey, initialPx));
  const live = useRef(sizePx);
  const dragEnd = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => dragEnd.current?.(), []);

  const clamp = useCallback(
    (px: number) => {
      const length = viewport && typeof window !== 'undefined'
        ? (axis === 'x' ? window.innerWidth : window.innerHeight)
        : hostLength(host.current, axis);
      const most = Math.min(maxPx, length - reservePx, length * maxShare);
      const least = Math.max(minPx, minShare ? length * minShare : 0);
      return Math.round(Math.min(length, Math.max(least, Math.min(px, most))));
    },
    [axis, host, minPx, reservePx, minShare, maxShare, maxPx, viewport],
  );

  const shown = viewport ? clamp(expandedPx ?? sizePx) : sizePx;
  live.current = shown;

  const commit = useCallback(
    (px: number) => {
      setSizePx(px);
      store(storageKey, px);
      onCommit?.();
    },
    [storageKey, onCommit],
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || dragEnd.current) return;
      const handle = event.currentTarget;
      const startPointer = axis === 'x' ? event.clientX : event.clientY;
      const startPx = viewport && host.current ? hostLength(host.current, axis) || live.current : live.current;
      let nextPx = startPx;
      handle.setPointerCapture(event.pointerId);
      handle.dataset.dragging = 'true';
      const onMove = (move: globalThis.PointerEvent): void => {
        if (move.pointerId !== event.pointerId) return;
        const pointer = axis === 'x' ? move.clientX : move.clientY;
        nextPx = clamp(startPx + grows * (pointer - startPointer));
        host.current?.style.setProperty(cssVar, `${nextPx}px`);
      };
      const clear = (): void => {
        dragEnd.current = null;
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        handle.removeEventListener('lostpointercapture', onEnd);
        delete handle.dataset.dragging;
      };
      dragEnd.current = clear;
      const onEnd = (end: globalThis.PointerEvent): void => {
        if (end.pointerId !== event.pointerId) return;
        clear();
        if (end.type === 'pointercancel') host.current?.style.setProperty(cssVar, `${live.current}px`);
        else if (nextPx !== startPx) commit(nextPx);
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onEnd);
      handle.addEventListener('pointercancel', onEnd);
      handle.addEventListener('lostpointercapture', onEnd);
      event.preventDefault();
    },
    [axis, clamp, commit, cssVar, grows, host, viewport],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Enter' || event.key === 'Home') {
        event.preventDefault();
        commit(clamp(fitPx?.() ?? initialPx));
        return;
      }
      if (axis === 'x' ? /Up|Down/.test(event.key) : /Left|Right/.test(event.key)) return;
      const direction = KEY_GROWS[event.key];
      if (direction === undefined) return;
      event.preventDefault();
      commit(clamp(live.current + grows * direction * KEY_STEP_PX));
    },
    [axis, clamp, commit, grows, fitPx, initialPx],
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
    commit(clamp(fitPx?.() ?? initialPx));
  }, [clamp, commit, fitPx, initialPx]);

  return [shown, { onPointerDown, onKeyDown, onDoubleClick }] as const;
}
