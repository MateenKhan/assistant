import { type PointerEvent, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconRename } from '../../components/panel-icons';
import { editVolumeLine, setVolumeLine, useSoundSettings, volumeLineOf } from './sound-settings';
import {
  FLAT_LINE,
  gainShare,
  gainWords,
  lineGainAt,
  shareGain,
  type VolumeLine,
  withLineScaled,
  withPointAdded,
  withPointMoved,
  withPointRemoved,
} from './volume-line';
import styles from './volume-line.module.css';

const MS_PER_SECOND = 1000;
const MOVE_PX = 4;
const LONG_PRESS_MS = 550;
const PERCENT = 100;
const LINE_STEPS = 160;

type Grab =
  | { readonly kind: 'line'; readonly x: number; readonly y: number; readonly line: VolumeLine; readonly gain: number; moved: boolean }
  | { readonly kind: 'point'; readonly x: number; readonly y: number; readonly index: number; moved: boolean; timer: number | null };

type Props = { readonly clipId: string; readonly lengthMs: number; readonly pixelsPerSecond: number };

function topShare(gain: number): number {
  return 1 - gainShare(gain);
}

export function VolumePencil({ clipId }: Readonly<{ clipId: string }>): JSX.Element {
  const editing = useSoundSettings((state) => state.editingLineId === clipId);
  return (
    <span className={styles.pencil} onPointerDown={(event) => event.stopPropagation()}>
      <IconButton
        icon={IconRename}
        label={editing ? 'Stop editing the volume line' : 'Edit the volume line on this clip'}
        testId={`animate-volume-edit-${clipId}`}
        pressed={editing}
        hitPad
        tooltip={false}
        onClick={() => editVolumeLine(editing ? null : clipId)}
      />
    </span>
  );
}

export function VolumeLineEditor({ clipId, lengthMs, pixelsPerSecond }: Props): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const grab = useRef<Grab | null>(null);
  const [reading, setReading] = useState<{ readonly x: number; readonly gain: number } | null>(null);
  const line = useSoundSettings((state) => state.lines?.[clipId]) ?? FLAT_LINE;
  const widthPx = (lengthMs / MS_PER_SECOND) * pixelsPerSecond;
  const toPx = (ms: number): number => (ms / MS_PER_SECOND) * pixelsPerSecond;
  const place = (event: PointerEvent<Element>): { readonly atMs: number; readonly gain: number; readonly x: number } => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { atMs: 0, gain: 1, x: 0 };
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    return { atMs: (x / rect.width) * lengthMs, gain: shareGain(1 - (event.clientY - rect.top) / rect.height), x };
  };
  const now = (): VolumeLine => volumeLineOf(clipId) ?? FLAT_LINE;
  const remove = (index: number): void => {
    setVolumeLine(clipId, withPointRemoved(now(), index));
    grab.current = null;
    setReading(null);
  };
  const startLine = (event: PointerEvent<SVGPathElement>): void => {
    event.stopPropagation();
    const at = place(event);
    grab.current = { kind: 'line', x: event.clientX, y: event.clientY, line: now(), gain: lineGainAt(now(), at.atMs), moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const startPoint = (index: number) => (event: PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    const timer = window.setTimeout(() => remove(index), LONG_PRESS_MS);
    grab.current = { kind: 'point', x: event.clientX, y: event.clientY, index, moved: false, timer };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<Element>): void => {
    const held = grab.current;
    if (!held) return;
    event.stopPropagation();
    if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < MOVE_PX) return;
    held.moved = true;
    const at = place(event);
    if (held.kind === 'point') {
      if (held.timer !== null) window.clearTimeout(held.timer);
      held.timer = null;
      setVolumeLine(clipId, withPointMoved(now(), held.index, { atMs: at.atMs, gain: at.gain }, lengthMs));
      setReading({ x: at.x, gain: at.gain });
      return;
    }
    setVolumeLine(clipId, withLineScaled(held.line, held.gain, at.gain));
    setReading({ x: at.x, gain: at.gain });
  };
  const end = (event: PointerEvent<Element>): void => {
    const held = grab.current;
    grab.current = null;
    setReading(null);
    if (!held) return;
    event.stopPropagation();
    if (held.kind === 'point' && held.timer !== null) window.clearTimeout(held.timer);
    if (held.kind === 'line' && !held.moved) setVolumeLine(clipId, withPointAdded(now(), place(event).atMs).line);
  };
  const steps = Math.max(2, Math.min(LINE_STEPS, Math.round(widthPx / 4)));
  const path = Array.from({ length: steps + 1 }, (_, step) => {
    const ms = (step / steps) * lengthMs;
    return `${step === 0 ? 'M' : 'L'}${toPx(ms).toFixed(1)} ${(topShare(lineGainAt(line, ms)) * PERCENT).toFixed(2)}`;
  }).join(' ');
  return (
    <div
      ref={box}
      className={styles.editor}
      data-testid={`animate-volume-line-${clipId}`}
      data-points={line.points.length}
      data-gain={line.gain.toFixed(3)}
    >
      <svg className={styles.lineArt} viewBox={`0 0 ${Math.max(1, widthPx)} ${PERCENT}`} preserveAspectRatio="none" aria-hidden="true">
        <path className={styles.lineStroke} d={path} vectorEffect="non-scaling-stroke" />
        <path
          className={styles.lineHit}
          d={path}
          vectorEffect="non-scaling-stroke"
          data-testid={`animate-volume-line-hit-${clipId}`}
          onPointerDown={startLine}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </svg>
      {line.points.map((point, index) => (
        <span
          key={`${index}-${point.atMs}`}
          className={styles.point}
          data-testid={`animate-volume-point-${clipId}-${index}`}
          data-active={grab.current?.kind === 'point' && grab.current.index === index ? 'true' : 'false'}
          style={{ left: toPx(point.atMs), top: `${topShare(point.gain) * PERCENT}%` }}
          role="slider"
          aria-label="Volume point"
          aria-valuemin={0}
          aria-valuemax={1000}
          aria-valuenow={Math.round(point.gain * PERCENT)}
          tabIndex={0}
          onPointerDown={startPoint(index)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onDoubleClick={(event) => {
            event.stopPropagation();
            remove(index);
          }}
        />
      ))}
      {reading && (
        <span className={styles.reading} style={{ left: reading.x }} data-testid="animate-volume-reading">
          {gainWords(reading.gain)}
        </span>
      )}
    </div>
  );
}

type LayerProps = Props & { readonly picked: boolean };

export function VolumeLineLayer({ clipId, lengthMs, pixelsPerSecond, picked }: LayerProps): JSX.Element | null {
  const editing = useSoundSettings((state) => state.editingLineId === clipId);
  return (
    <>
      {editing && <VolumeLineEditor clipId={clipId} lengthMs={lengthMs} pixelsPerSecond={pixelsPerSecond} />}
      {picked && <VolumePencil clipId={clipId} />}
    </>
  );
}
