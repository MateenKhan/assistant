import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { normalisedDegrees, type Placement } from '../legacy/cutting-room/placement/placement';
import type { FitMode } from '../legacy/cutting-room/plain/framing';
import { useVideoClips, type VideoClip } from '../video-clips';
import { CropEdges } from './CropEdges';
import { placeClip } from './clip-edits';
import { motionOf } from './clip-piece';
import { fittedSize } from './fitted-size';
import styles from './media.module.css';
import { useAnimateMedia } from './media-store';
import type { BoxSize } from './use-element-size';

const PERCENT = 100;
const DEGREES_PER_RADIAN = 180 / Math.PI;

type Point = { readonly x: number; readonly y: number };
type Grip = 'move' | 'scale' | 'turn';
type Drag = {
  readonly grip: Grip;
  readonly start: Placement;
  readonly points: Map<number, Point>;
  readonly first: Map<number, Point>;
  readonly centre: Point;
};

function distance(one: Point, other: Point): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}

function angle(from: Point, to: Point): number {
  return Math.atan2(to.y - from.y, to.x - from.x) * DEGREES_PER_RADIAN;
}

function middle(points: readonly Point[]): Point {
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

function nextPlacement(drag: Drag, unit: number): Placement {
  const { start, centre } = drag;
  const ids = [...drag.points.keys()];
  const now = ids.map((id) => drag.points.get(id) as Point);
  const was = ids.map((id) => drag.first.get(id) ?? (drag.points.get(id) as Point));
  if (now.length >= 2) {
    const shift = {
      x: middle(now).x - middle(was).x,
      y: middle(now).y - middle(was).y,
    };
    const grow = distance(now[0], now[1]) / Math.max(1, distance(was[0], was[1]));
    const turn = angle(now[0], now[1]) - angle(was[0], was[1]);
    return {
      x: start.x + shift.x / unit,
      y: start.y + shift.y / unit,
      scalePercent: start.scalePercent * grow,
      rotationDegrees: normalisedDegrees(start.rotationDegrees + turn),
    };
  }
  const point = now[0];
  const first = was[0];
  if (drag.grip === 'move')
    return {
      ...start,
      x: start.x + (point.x - first.x) / unit,
      y: start.y + (point.y - first.y) / unit,
    };
  if (drag.grip === 'scale')
    return {
      ...start,
      scalePercent: start.scalePercent * (distance(point, centre) / Math.max(1, distance(first, centre))),
    };
  return {
    ...start,
    rotationDegrees: normalisedDegrees(start.rotationDegrees + angle(centre, point) - angle(centre, first)),
  };
}

type Props = {
  readonly clip: VideoClip;
  readonly localS: number;
  readonly frame: BoxSize;
  readonly natural: BoxSize | null;
  readonly fit: FitMode;
};

export function TransformHandles({ clip, localS, frame, natural, fit }: Props): JSX.Element | null {
  const on = useAnimateMedia((state) => state.handles);
  const cropping = useAnimateMedia((state) => state.cropping);
  const selected = useVideoClips((state) => state.selectedId === clip.id);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [active, setActive] = useState(false);
  if (!on || !selected || frame.width <= 0) return null;
  const unit = Math.min(frame.width, frame.height);
  const { placement } = motionOf(clip, localS);
  const size = fittedSize(natural, frame, fit);
  const scale = placement.scalePercent / PERCENT;
  const begin =
    (grip: Grip) =>
    (event: ReactPointerEvent<HTMLElement>): void => {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      const rect = box.current?.parentElement?.getBoundingClientRect();
      const centre = rect
        ? {
            x: rect.left + rect.width / 2 + placement.x * unit,
            y: rect.top + rect.height / 2 + placement.y * unit,
          }
        : { x: 0, y: 0 };
      const point = { x: event.clientX, y: event.clientY };
      const current = drag.current;
      if (current) {
        current.points.set(event.pointerId, point);
        const restart: Drag = {
          grip: 'move',
          start: nextPlacement(current, unit),
          points: new Map(current.points),
          first: new Map(current.points),
          centre,
        };
        drag.current = restart;
      } else {
        drag.current = {
          grip,
          start: placement,
          points: new Map([[event.pointerId, point]]),
          first: new Map([[event.pointerId, point]]),
          centre,
        };
      }
      setActive(true);
    };
  const move = (event: ReactPointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    const current = drag.current;
    if (!current || !current.points.has(event.pointerId)) return;
    current.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    placeClip(clip.id, nextPlacement(current, unit), localS);
  };
  const end = (event: ReactPointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    const current = drag.current;
    if (!current) return;
    const settled = nextPlacement(current, unit);
    current.points.delete(event.pointerId);
    current.first.delete(event.pointerId);
    if (current.points.size === 0) {
      drag.current = null;
      setActive(false);
      return;
    }
    drag.current = {
      grip: 'move',
      start: settled,
      points: new Map(current.points),
      first: new Map(current.points),
      centre: current.centre,
    };
  };
  const grip = (kind: Grip, className: string, testId: string): JSX.Element => (
    <span
      className={className}
      data-testid={testId}
      onPointerDown={begin(kind)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
  return (
    <div
      ref={box}
      className={styles.handles}
      style={{
        width: size.width * scale,
        height: size.height * scale,
        transform: `translate(-50%, -50%) translate(${placement.x * unit}px, ${placement.y * unit}px) rotate(${placement.rotationDegrees}deg)`,
      }}
      data-testid="animate-media-handles"
      data-scale={String(Math.round(placement.scalePercent))}
      data-turn={String(Math.round(placement.rotationDegrees))}
      onPointerDown={begin('move')}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {cropping && (
        <CropEdges clip={clip} rotationDegrees={placement.rotationDegrees} width={size.width * scale} height={size.height * scale} />
      )}
      {!cropping && grip('scale', `${styles.corner} ${styles.cornerNw}`, 'animate-media-scale-nw')}
      {!cropping && grip('scale', `${styles.corner} ${styles.cornerNe}`, 'animate-media-scale-ne')}
      {!cropping && grip('scale', `${styles.corner} ${styles.cornerSw}`, 'animate-media-scale-sw')}
      {!cropping && grip('scale', `${styles.corner} ${styles.cornerSe}`, 'animate-media-scale-se')}
      {!cropping && grip('turn', styles.turn, 'animate-media-turn')}
      {active && (
        <span
          className={styles.readout}
          style={{
            transform: `translateX(-50%) rotate(${-placement.rotationDegrees}deg)`,
          }}
        >
          {`${Math.round(placement.scalePercent)}% · ${Math.round(placement.rotationDegrees)}°`}
        </span>
      )}
    </div>
  );
}
