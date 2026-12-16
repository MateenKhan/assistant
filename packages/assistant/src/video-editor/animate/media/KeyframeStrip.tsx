import { type PointerEvent, useRef, useState } from 'react';
import { seekAnimate } from '../animate-store';
import type { VideoClip } from '../video-clips';
import styles from './effect-controls.module.css';
import { keyTimesOf, moveKeyframe } from './motion-edits';

/** The clip's own little timeline, as on the right of Premiere's Effect Controls: its keyframes, and the play line. */

const MS_PER_SECOND = 1000;
const CLICK_PX = 3;

type Drag = { readonly fromS: number; readonly x: number; atS: number; moved: boolean };

export function KeyframeStrip({ clip, localS }: { readonly clip: VideoClip; readonly localS: number }): JSX.Element {
  const bar = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const times = keyTimesOf(clip);
  const share = (seconds: number): string => `${(Math.min(clip.seconds, Math.max(0, seconds)) / clip.seconds) * 100}%`;
  const secondsAt = (clientX: number): number => {
    const box = bar.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    return Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * clip.seconds;
  };
  const seek = (seconds: number): void => seekAnimate((clip.startS + seconds) * MS_PER_SECOND);
  return (
    <div
      ref={bar}
      className={styles.strip}
      role="slider"
      tabIndex={-1}
      aria-label="This clip's keyframes: click to move the play line, drag a diamond to move a keyframe"
      aria-valuemin={0}
      aria-valuemax={clip.seconds}
      aria-valuenow={localS}
      data-testid="animate-fx-strip"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) seek(secondsAt(event.clientX));
      }}
    >
      <span className={styles.stripLine} style={{ left: share(localS) }} aria-hidden="true" />
      {times.map((time) => {
        const atS = drag && drag.fromS === time ? drag.atS : time;
        return (
          <button
            key={time}
            type="button"
            className={styles.diamond}
            style={{ left: share(atS) }}
            aria-label={`Keyframe at ${time.toFixed(2)} s: click to go there, drag to move it`}
            data-testid="animate-fx-diamond"
            data-at={time.toFixed(2)}
            onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
              event.stopPropagation();
              event.currentTarget.setPointerCapture(event.pointerId);
              setDrag({ fromS: time, x: event.clientX, atS: time, moved: false });
            }}
            onPointerMove={(event) => {
              if (!drag || drag.fromS !== time) return;
              const moved = drag.moved || Math.abs(event.clientX - drag.x) >= CLICK_PX;
              setDrag({ ...drag, moved, atS: moved ? secondsAt(event.clientX) : time });
            }}
            onPointerUp={() => {
              if (drag?.moved) moveKeyframe(clip.id, drag.fromS, drag.atS);
              seek(drag?.moved ? drag.atS : time);
              setDrag(null);
            }}
            onPointerCancel={() => setDrag(null)}
          />
        );
      })}
    </div>
  );
}
