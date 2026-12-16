import { type CSSProperties, type KeyboardEvent, lazy, type PointerEvent, Suspense, useRef, useState } from 'react';
import { ComposerStageSlot } from './ComposerStageSlot';
import styles from './composer.module.css';
import { useComposerHost } from './host-scope';
import { keyOf } from '../../cutting-room/storage/storage-keys';

const ComposerLane = lazy(() => import('./ComposerLane'));

const SPLIT_KEY = 'composer-pads-share';
const DEFAULT_SHARE = 0.6;
const LEAST_SHARE = 0.2;
const MOST_SHARE = 0.85;
const KEY_STEP = 0.05;
const FALLBACK_PIXELS_PER_SECOND = 60;

function storedShare(): number {
  const value = Number(localStorage.getItem(keyOf(SPLIT_KEY)));
  return value >= LEAST_SHARE && value <= MOST_SHARE ? value : DEFAULT_SHARE;
}

function clampShare(share: number): number {
  return Math.min(MOST_SHARE, Math.max(LEAST_SHARE, share));
}

export function ComposerWorkspace(): JSX.Element {
  const [share, setShare] = useState(storedShare);
  const box = useRef<HTMLDivElement>(null);
  const keep = (next: number): void => {
    const clamped = clampShare(next);
    setShare(clamped);
    localStorage.setItem(keyOf(SPLIT_KEY), String(clamped));
  };
  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    keep((event.clientY - rect.top) / rect.height);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'ArrowUp') keep(share - KEY_STEP);
    else if (event.key === 'ArrowDown') keep(share + KEY_STEP);
    else return;
    event.preventDefault();
  };
  const Timeline = useComposerHost().Timeline;
  return (
    <div
      ref={box}
      className={styles.workspace}
      style={{ '--pads-share': `${share * 100}%` } as CSSProperties}
      data-testid="composer-workspace"
    >
      <div className={styles.padsArea}>
        <ComposerStageSlot />
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-label="Resize the pads and the timeline"
        aria-orientation="horizontal"
        aria-valuenow={Math.round(share * 100)}
        className={styles.workspaceSplit}
        data-testid="composer-split"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onKeyDown={onKey}
        onDoubleClick={() => keep(DEFAULT_SHARE)}
      />
      <div className={styles.timelineArea}>
        <Suspense fallback={null}>{Timeline ? <Timeline /> : <ComposerLane pixelsPerSecond={FALLBACK_PIXELS_PER_SECOND} />}</Suspense>
      </div>
    </div>
  );
}
