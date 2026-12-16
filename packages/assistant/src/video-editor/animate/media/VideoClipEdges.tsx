import { type PointerEvent, useRef } from 'react';
import styles from '../animate-view.module.css';
import { showSnapGuide, snappedDeltaMs, snapTargetsMs } from '../tracks/snap-targets';
import { selectVideoClip, updateVideoClip, useVideoClips, type VideoClip } from '../video-clips';
import { type TrimEdge, trimmedVideoClip } from './video-trim';

const MS_PER_SECOND = 1000;

type Hold = {
  readonly edge: TrimEdge;
  readonly x: number;
  readonly clip: VideoClip;
  readonly targets: readonly number[];
};

export function VideoClipEdges({ clip, pixelsPerSecond }: Readonly<{ clip: VideoClip; pixelsPerSecond: number }>): JSX.Element {
  const hold = useRef<Hold | null>(null);
  const begin = (edge: TrimEdge) => (event: PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    selectVideoClip(clip.id);
    hold.current = {
      edge,
      x: event.clientX,
      clip,
      targets: snapTargetsMs(clip.id),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLSpanElement>): void => {
    const now = hold.current;
    if (!now) return;
    const rawMs = ((event.clientX - now.x) / pixelsPerSecond) * MS_PER_SECOND;
    const lengthMs = now.clip.seconds * MS_PER_SECOND;
    const found = snappedDeltaMs(now.targets, now.clip.startS * MS_PER_SECOND, lengthMs, rawMs, now.edge);
    showSnapGuide(found.guideMs);
    const trimmed = trimmedVideoClip(now.clip, now.edge, found.deltaMs / MS_PER_SECOND);
    if (useVideoClips.getState().clips.some((one) => one.id === clip.id)) updateVideoClip(clip.id, () => trimmed);
  };
  const end = (): void => {
    if (hold.current) showSnapGuide(null);
    hold.current = null;
  };
  const handlers = (edge: TrimEdge) => ({
    onPointerDown: begin(edge),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
  });
  return (
    <>
      <span
        className={styles.blockEdgeStart}
        data-edge="start"
        data-testid={`animate-video-clip-${clip.id}-start`}
        {...handlers('start')}
      />
      <span className={styles.blockEdge} data-edge="end" data-testid={`animate-video-clip-${clip.id}-end`} {...handlers('end')} />
    </>
  );
}
