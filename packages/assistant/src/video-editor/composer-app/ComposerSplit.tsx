import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { ComposerStageSlot } from '../packages/composer';
import styles from './standalone-composer.module.css';
import { StandaloneTimeline } from './StandaloneTimeline';
import { keyOf } from '../cutting-room/storage/storage-keys';

const SHARE_KEY = 'composer-page-pads-share';
const DEFAULT_SHARE = 0.6;
const FOLDED_SHARE = 0.14;
const FULL_SHARE = 1;
const SNAP_TO_FULL = 0.9;
const KEY_STEP = 0.05;
const TAP_SLOP_PX = 8;
const PERCENT = 100;
const LESS_KEYS: readonly string[] = ['ArrowUp', 'ArrowLeft'];
const MORE_KEYS: readonly string[] = ['ArrowDown', 'ArrowRight'];

type Press = { readonly x: number; readonly y: number; moved: boolean; share: number };

function fitted(share: number): number {
  if (share >= SNAP_TO_FULL) return FULL_SHARE;
  return Math.max(FOLDED_SHARE, share);
}

function storedShare(): number {
  const raw = localStorage.getItem(keyOf(SHARE_KEY));
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) ? fitted(value) : DEFAULT_SHARE;
}

function asPercent(share: number): string {
  return `${share * PERCENT}%`;
}

export function ComposerSplit(): JSX.Element {
  const [share, setShare] = useState(storedShare);
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const keep = (next: number): void => {
    const kept = fitted(next);
    setShare(kept);
    localStorage.setItem(keyOf(SHARE_KEY), String(kept));
  };
  const shareAt = (event: PointerEvent<HTMLDivElement>): number => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return share;
    const handle = event.currentTarget;
    const sideBySide = handle.offsetHeight > handle.offsetWidth;
    return sideBySide ? (event.clientX - rect.left) / rect.width : (event.clientY - rect.top) / rect.height;
  };
  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, moved: false, share };
  };
  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    const now = press.current;
    if (!now) return;
    if (!now.moved && Math.hypot(event.clientX - now.x, event.clientY - now.y) < TAP_SLOP_PX) return;
    now.moved = true;
    now.share = fitted(shareAt(event));
    box.current?.style.setProperty('--pads-share', asPercent(now.share));
  };
  const onUp = (): void => {
    const now = press.current;
    press.current = null;
    if (!now) return;
    if (now.moved) keep(now.share);
    else keep(share === FULL_SHARE ? DEFAULT_SHARE : FULL_SHARE);
  };
  const onCancel = (): void => {
    press.current = null;
    box.current?.style.setProperty('--pads-share', asPercent(share));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (LESS_KEYS.includes(event.key)) keep(share - KEY_STEP);
    else if (MORE_KEYS.includes(event.key)) keep(share + KEY_STEP);
    else return;
    event.preventDefault();
  };
  return (
    <div ref={box} className={styles.split} style={{ '--pads-share': asPercent(share) } as CSSProperties} data-testid="composer-workspace">
      <div className={styles.pads}>
        <ComposerStageSlot />
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-label="Drag to give the pads more or less of the screen"
        aria-valuenow={Math.round(share * PERCENT)}
        className={styles.splitHandle}
        data-testid="composer-split"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onKeyDown={onKey}
      />
      <div className={styles.lanes}>
        <StandaloneTimeline />
      </div>
    </div>
  );
}
