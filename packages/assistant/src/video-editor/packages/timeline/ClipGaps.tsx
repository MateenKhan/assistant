import type { CSSProperties } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconDelete } from '../../components/panel-icons';

const MS_PER_SECOND = 1000;
const LEAST_GAP_MS = 1;

export type ClipSpan = { readonly startMs: number; readonly endMs: number };

export type ClipGap = { readonly startMs: number; readonly lengthMs: number };

const GAP_LOOK: CSSProperties = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
};

const BUTTON_LOOK: CSSProperties = { pointerEvents: 'auto' };

export function gapsBetween(spans: readonly ClipSpan[]): ClipGap[] {
  const sorted = [...spans].sort((a, b) => a.startMs - b.startMs);
  const gaps: ClipGap[] = [];
  let reachMs = Number.NEGATIVE_INFINITY;
  for (const span of sorted) {
    if (reachMs > Number.NEGATIVE_INFINITY && span.startMs - reachMs >= LEAST_GAP_MS)
      gaps.push({ startMs: reachMs, lengthMs: span.startMs - reachMs });
    reachMs = Math.max(reachMs, span.endMs);
  }
  return gaps;
}

export function shiftedLeft(startMs: number, gap: ClipGap): number {
  return startMs >= gap.startMs + gap.lengthMs ? startMs - gap.lengthMs : startMs;
}

export function ClipGaps({
  spans,
  pixelsPerSecond,
  testId,
  label = 'Close the gap',
  note,
  onClose,
}: Readonly<{
  note?: string;
  spans: readonly ClipSpan[];
  pixelsPerSecond: number;
  testId: string;
  label?: string;
  onClose: (gap: ClipGap) => void;
}>): JSX.Element {
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  return (
    <>
      {gapsBetween(spans).map((gap) => (
        <span
          key={gap.startMs}
          style={{
            ...GAP_LOOK,
            left: toPx(gap.startMs),
            width: toPx(gap.lengthMs),
          }}
          data-testid={`${testId}-gap-${Math.round(gap.startMs)}`}
          data-gap-ms={String(Math.round(gap.lengthMs))}
          title={label}
        >
          {note && <span data-testid={`${testId}-gap-note`}>{note}</span>}
          <span style={BUTTON_LOOK} data-scrub-stop="true">
            <IconButton
              icon={IconDelete}
              label={label}
              testId={`${testId}-gap-close-${Math.round(gap.startMs)}`}
              onClick={() => onClose(gap)}
            />
          </span>
        </span>
      ))}
    </>
  );
}
