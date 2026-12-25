import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { IconButton } from '../../ui/IconButton';
import { useMessageSettings } from './message-list-settings';

export type LongTextProps = {
  text: string;
};

function selecting(): boolean {
  const selection = typeof window === 'undefined' ? null : window.getSelection();
  return selection !== null && !selection.isCollapsed;
}

export function LongText({ text }: LongTextProps) {
  const { questionPreviewChars, labels } = useMessageSettings();
  const long = text.length > questionPreviewChars;
  const [open, setOpen] = useState(false);
  const [tall, setTall] = useState(false);
  const body = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = body.current;
    if (open || long || !element) return undefined;
    const measure = (): void => setTall(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, open, long]);
  const folds = long || tall;
  const folded = folds && !open;
  const toggle = (): void => setOpen((now) => !now);
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (!folds || selecting() || (event.target as HTMLElement).closest('button, a')) return;
    toggle();
  };
  return (
    <div
      className="assistant-long"
      data-folds={folds || undefined}
      data-folded={folds ? String(folded) : undefined}
      data-testid="message-long"
      onClick={onClick}
    >
      <p ref={body} dir="auto" className="assistant-prose assistant-long-text" data-clamped={open ? undefined : 'true'} data-testid="message-text">
        {folded && long ? text.slice(0, questionPreviewChars) : text}
      </p>
      {folds ? (
        <span className="assistant-long-toggle">
          <IconButton
            icon="chevron"
            size="small"
            pressed={open}
            aria-label={open ? labels.showLess : labels.showMore}
            data-testid="message-long-toggle"
            onPress={toggle}
          />
        </span>
      ) : null}
    </div>
  );
}
