import { type PointerEvent as ReactPointerEvent, useRef } from 'react';
import { type CropShares, updateVideoClip, type VideoClip } from '../video-clips';
import styles from './media.module.css';
import { cropWithin } from './media-file';

const PERCENT = 100;
const RADIANS_PER_DEGREE = Math.PI / 180;
const NO_CROP: CropShares = { left: 0, top: 0, right: 0, bottom: 0 };
const EDGES = ['left', 'top', 'right', 'bottom'] as const;
type Edge = (typeof EDGES)[number];

type Props = {
  readonly clip: VideoClip;
  readonly rotationDegrees: number;
  readonly width: number;
  readonly height: number;
};

type Drag = {
  readonly x: number;
  readonly y: number;
  readonly start: CropShares;
};

function movedShare(edge: Edge, along: number, down: number, width: number, height: number): number {
  if (edge === 'left') return along / width;
  if (edge === 'right') return -along / width;
  if (edge === 'top') return down / height;
  return -down / height;
}

export function CropEdges({ clip, rotationDegrees, width, height }: Props): JSX.Element {
  const drag = useRef<Drag | null>(null);
  const crop = clip.crop ?? NO_CROP;
  const begin = (event: ReactPointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start: crop };
  };
  const move =
    (edge: Edge) =>
    (event: ReactPointerEvent<HTMLElement>): void => {
      event.stopPropagation();
      const current = drag.current;
      if (!current) return;
      const turn = -rotationDegrees * RADIANS_PER_DEGREE;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const along = dx * Math.cos(turn) - dy * Math.sin(turn);
      const down = dx * Math.sin(turn) + dy * Math.cos(turn);
      const next = {
        ...current.start,
        [edge]: current.start[edge] + movedShare(edge, along, down, width, height),
      };
      const kept = cropWithin(EDGES.map((side) => next[side]));
      updateVideoClip(clip.id, (same) => ({ ...same, crop: kept }));
    };
  const end = (event: ReactPointerEvent<HTMLElement>): void => {
    event.stopPropagation();
    drag.current = null;
  };
  return (
    <div
      className={styles.cropBox}
      style={{
        left: `${crop.left * PERCENT}%`,
        top: `${crop.top * PERCENT}%`,
        right: `${crop.right * PERCENT}%`,
        bottom: `${crop.bottom * PERCENT}%`,
      }}
      data-testid="animate-media-crop"
      data-crop={EDGES.map((side) => Math.round(crop[side] * PERCENT)).join(',')}
    >
      {EDGES.map((edge) => (
        <span
          key={edge}
          className={`${styles.cropEdge} ${styles[`crop-${edge}`]}`}
          data-testid={`animate-media-crop-${edge}`}
          onPointerDown={begin}
          onPointerMove={move(edge)}
          onPointerUp={end}
          onPointerCancel={end}
        />
      ))}
    </div>
  );
}
