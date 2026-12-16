import { type RefObject, useEffect, useState } from 'react';

export const VIRTUAL_FROM_ROWS = 24;
const OVERSCAN_ROWS = 4;
const FALLBACK_ROW_PX = 36;

export type VisibleRows = { readonly first: number; readonly last: number; readonly rowPx: number };

function scrollerOf(element: HTMLElement): HTMLElement | null {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return null;
}

export function useVisibleRows(ref: RefObject<HTMLElement>, count: number): VisibleRows {
  const [range, setRange] = useState<VisibleRows>({ first: 0, last: count - 1, rowPx: FALLBACK_ROW_PX });
  const active = count > VIRTUAL_FROM_ROWS;
  useEffect(() => {
    const element = ref.current;
    if (!element || !active) {
      setRange({ first: 0, last: count - 1, rowPx: FALLBACK_ROW_PX });
      return undefined;
    }
    const scroller = scrollerOf(element);
    if (!scroller) return undefined;
    let frame = 0;
    const measure = (): void => {
      frame = 0;
      const row = element.querySelector<HTMLElement>('[data-track-id]');
      const rowPx = row?.offsetHeight || FALLBACK_ROW_PX;
      const top = element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor(-top / rowPx) - OVERSCAN_ROWS);
      const last = Math.min(count - 1, Math.ceil((scroller.clientHeight - top) / rowPx) + OVERSCAN_ROWS);
      setRange((was) => (was.first === first && was.last === last && was.rowPx === rowPx ? was : { first, last, rowPx }));
    };
    const onScroll = (): void => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    measure();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref, count, active]);
  return active ? range : { first: 0, last: count - 1, rowPx: range.rowPx };
}
