import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import './ui.css';

export type TooltipProps = {
  text: string;
  'data-testid': string;
  children: (describedBy: string) => ReactNode;
};

const isTouch = (event: PointerEvent): boolean => event.pointerType === 'touch';

export function Tooltip({ text, children, 'data-testid': testId }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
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
      <span role="tooltip" id={id} className="assistant-tooltip" data-testid={testId} hidden={!open}>
        {text}
      </span>
    </span>
  );
}
