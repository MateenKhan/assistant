import { type PointerEvent, type RefObject, useCallback, useEffect, useState } from 'react';

export type FoldState = 'open' | 'folding' | 'folded' | 'opening';

const FOLD_SWIPE_PX = 56;
const UNFOLD_SWIPE_PX = 24;
const TAP_SLOP_PX = 8;

export type Fold = {
  readonly state: FoldState;
  readonly fold: () => void;
  readonly unfold: () => void;
  readonly onDockSettled: () => void;
  readonly onGrabberDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onPillDown: (event: PointerEvent<HTMLElement>) => void;
};

function follow(event: PointerEvent<HTMLElement>, onMove: (dy: number) => void, onEnd: (dy: number, cancelled: boolean) => void): void {
  const target = event.currentTarget;
  const startY = event.clientY;
  target.setPointerCapture(event.pointerId);
  const move = (next: globalThis.PointerEvent): void => onMove(next.clientY - startY);
  const end = (last: globalThis.PointerEvent): void => {
    target.removeEventListener('pointermove', move);
    target.removeEventListener('pointerup', end);
    target.removeEventListener('pointercancel', end);
    onEnd(last.clientY - startY, last.type === 'pointercancel');
  };
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
}

export function useFold(dock: RefObject<HTMLElement>): Fold {
  const [state, setState] = useState<FoldState>('open');

  useEffect(() => {
    if (state !== 'opening') return undefined;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setState('open'));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [state]);

  const fold = useCallback(() => setState('folding'), []);
  const unfold = useCallback(() => setState('opening'), []);
  const onDockSettled = useCallback(() => setState((now) => (now === 'folding' ? 'folded' : now)), []);

  const onGrabberDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      const element = dock.current;
      follow(
        event,
        (dy) => {
          if (!element) return;
          element.dataset.dragging = 'true';
          element.style.transform = `translate3d(0, ${Math.max(0, dy)}px, 0)`;
        },
        (dy, cancelled) => {
          if (element) {
            delete element.dataset.dragging;
            element.style.transform = '';
          }
          if (cancelled) return;
          if (dy > FOLD_SWIPE_PX || Math.abs(dy) < TAP_SLOP_PX) fold();
        },
      );
    },
    [dock, fold],
  );

  const onPillDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      follow(
        event,
        () => undefined,
        (dy, cancelled) => {
          if (cancelled) return;
          if (dy < -UNFOLD_SWIPE_PX || Math.abs(dy) < TAP_SLOP_PX) unfold();
        },
      );
    },
    [unfold],
  );

  return { state, fold, unfold, onDockSettled, onGrabberDown, onPillDown };
}
