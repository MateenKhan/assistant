import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import styles from './effect-controls.module.css';

/** Premiere's blue number: drag sideways to change it (Shift: 10x, Alt: fine), click to type a value. */

type Props = {
  readonly label: string;
  readonly testId: string;
  readonly value: number;
  readonly step: number;
  readonly digits: number;
  readonly unit?: string;
  readonly min?: number;
  readonly max?: number;
  readonly onChange: (value: number) => void;
};

const DRAG_START_PX = 3;
const FAST = 10;
const FINE = 0.1;

function clamp(value: number, min: number | undefined, max: number | undefined): number {
  return Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, value));
}

export function ScrubNumber({ label, testId, value, step, digits, unit = '', min, max, onChange }: Props): JSX.Element {
  const [typing, setTyping] = useState<string | null>(null);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const shown = value.toFixed(digits);
  const commit = (): void => {
    const typed = Number.parseFloat((typing ?? '').replace(',', '.'));
    if (Number.isFinite(typed)) onChange(clamp(typed, min, max));
    setTyping(null);
  };
  if (typing !== null)
    return (
      <input
        className={styles.numberInput}
        aria-label={label}
        data-testid={`${testId}-input`}
        // biome-ignore lint/a11y/noAutofocus: the field opens because the person clicked the number to type.
        autoFocus
        inputMode="decimal"
        value={typing}
        onChange={(event) => setTyping(event.target.value)}
        onBlur={commit}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (event.key === 'Enter') commit();
          if (event.key === 'Escape') {
            event.stopPropagation();
            setTyping(null);
          }
        }}
        onFocus={(event) => event.target.select()}
      />
    );
  return (
    <button
      type="button"
      className={styles.number}
      aria-label={`${label}: ${shown}${unit}. Drag sideways to change, or click to type.`}
      data-testid={testId}
      data-value={shown}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, from: value, moved: false };
      }}
      onPointerMove={(event: PointerEvent<HTMLButtonElement>) => {
        const now = drag.current;
        if (!now) return;
        const dx = event.clientX - now.x;
        if (!now.moved && Math.abs(dx) < DRAG_START_PX) return;
        now.moved = true;
        const rate = event.shiftKey ? FAST : event.altKey ? FINE : 1;
        onChange(clamp(now.from + dx * step * rate, min, max));
      }}
      onPointerUp={() => {
        const now = drag.current;
        drag.current = null;
        if (now && !now.moved) setTyping(shown);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setTyping(shown);
        }
      }}
    >
      {shown}
      {unit && <span className={styles.unit}>{unit}</span>}
    </button>
  );
}
