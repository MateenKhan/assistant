import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { usePaneSize } from '../../use-pane-size';

export type ChatResizeOptions = {
  storageKey: string;
  label?: string;
  initialPx?: number;
  minPx?: number;
  maxPx?: number;
  expandedPx?: number;
  /* keep: For a docked window, assign --assistant-chat-width to this surrounding panel. */
  host?: RefObject<HTMLElement>;
};

type Props = ChatResizeOptions & {
  expanded: boolean;
  onRestore: () => void;
  'data-testid'?: string;
};

const variable = '--assistant-chat-width';

export function ChatResizeHandle({
  storageKey, label = 'Resize chat', initialPx = 420, minPx = 320, maxPx = 1100, expandedPx = maxPx,
  host, expanded, onRestore, 'data-testid': testId = 'chat-resize',
}: Props) {
  const edge = useRef<HTMLDivElement>(null);
  const parent = useRef<HTMLElement | null>(null);
  const panel = host ?? parent;
  const [space, setSpace] = useState(() => typeof window === 'undefined' ? maxPx : window.innerWidth);
  const max = Math.max(1, Math.min(maxPx, space));
  const min = Math.max(1, Math.min(minPx, max));
  const [px, handle] = usePaneSize({
    storageKey, initialPx, minPx: min, maxPx: max, expandedPx: expanded ? expandedPx : undefined,
    onCommit: onRestore, axis: 'x', grows: -1, host: panel, cssVar: variable, reservePx: 0, viewport: true,
  });

  useLayoutEffect(() => {
    const update = () => setSpace(window.innerWidth);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  useLayoutEffect(() => {
    parent.current = edge.current?.parentElement ?? null;
    // keep: An ancestor ref is attached after its children's layout effects.
    let live = true;
    let element: HTMLElement | null = null;
    const apply = () => {
      if (!live) return;
      element = panel.current;
      element?.style.setProperty(variable, px + 'px');
    };
    if (panel.current) apply();
    else queueMicrotask(apply);
    return () => {
      live = false;
      element?.style.removeProperty(variable);
    };
  }, [panel, px]);

  return (
    <div ref={edge} className="assistant-chat-resize" role="separator" tabIndex={0}
      aria-label={label} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max}
      aria-valuenow={px} aria-valuetext={px + ' px'} title={label} data-testid={testId} {...handle} />
  );
}
