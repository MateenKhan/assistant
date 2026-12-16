import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import './ui.css';

export type TooltipProps = {
  text: string;
  'data-testid': string;
  children: (describedBy: string) => ReactNode;
};

const EDGE_GAP = 8;

const isTouch = (event: PointerEvent): boolean => event.pointerType === 'touch';

function keepOnScreen(tip: HTMLElement): void {
  const anchor = tip.parentElement;
  if (!anchor) return;
  tip.style.left = 'auto';
  tip.style.right = '0px';
  tip.dataset.side = 'above';
  const around = anchor.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const centred = around.left + around.width / 2 - box.width / 2;
  const left = Math.max(EDGE_GAP, Math.min(centred, width - EDGE_GAP - box.width));
  tip.style.left = `${left - around.left}px`;
  tip.style.right = 'auto';
  if (box.top < EDGE_GAP) tip.dataset.side = 'below';
}

export function Tooltip({ text, children, 'data-testid': testId }: TooltipProps) {
  const id = useId();
  const tipRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!open || !tip) return undefined;
    const place = (): void => keepOnScreen(tip);
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      observer?.disconnect();
    };
  }, [open, text]);
  return (
    <span
      className="assistant-tooltip-anchor"
      onPointerEnter={(event) => !isTouch(event) && setOpen(true)}
      onPointerLeave={(event) => !isTouch(event) && setOpen(false)}
      onPointerDown={(event) => isTouch(event) && setOpen(true)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children(id)}
      <span ref={tipRef} role="tooltip" id={id} className="assistant-tooltip" data-testid={testId} hidden={!open}>
        {text}
      </span>
    </span>
  );
}
