import { type RefObject, useEffect } from 'react';
import { type ClipDragHost, type ClipLanding, type DraggedClip, timelineHost } from './host-port';
import { showSnapGuide, snappedDeltaMs, snapTargetsMs } from './snap';

const MS_PER_SECOND = 1000;
const START_DRAG_PX = 4;
const TOUCH_SLOP_PX = 8;
const LONG_PRESS_MS = 350;
const HAPTIC_MS = 10;
const GHOST_OPACITY = '0.45';
const HOME_OPACITY = '0.35';
const FLOAT_LAYER = '2147483000';
const ROW_SELECTOR = '[data-track-kind]';
const OWN_HANDLES = '[data-edge], button, input, [data-scrub-stop]';

type Session = {
  readonly pointerId: number;
  readonly touch: boolean;
  readonly host: ClipDragHost;
  readonly root: HTMLElement;
  readonly block: HTMLElement;
  readonly clip: DraggedClip;
  readonly startX: number;
  readonly startY: number;
  readonly grabX: number;
  readonly grabY: number;
  started: boolean;
  timer: number;
  float: HTMLElement | null;
  ghost: HTMLElement | null;
  newTrack: HTMLElement | null;
  landing: ClipLanding | null;
};

let session: Session | null = null;

function fixedCopy(block: HTMLElement, opacity: string): HTMLElement {
  const copy = block.cloneNode(true) as HTMLElement;
  const box = block.getBoundingClientRect();
  copy.removeAttribute('data-testid');
  Object.assign(copy.style, {
    position: 'fixed',
    margin: '0',
    transform: 'none',
    width: `${box.width}px`,
    height: `${box.height}px`,
    opacity,
    pointerEvents: 'none',
    zIndex: FLOAT_LAYER,
  });
  document.body.appendChild(copy);
  return copy;
}

function trackKindOf(row: HTMLElement): string {
  return row.dataset.trackKind ?? '';
}

type RowAt = { readonly row: HTMLElement; readonly box: DOMRect };

type NewTrackSpot = { readonly beside: RowAt; readonly above: boolean };

function rowsAccepting(now: Session): RowAt[] {
  return [...now.root.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
    .filter((row) => now.host.accepts(now.clip.kind, trackKindOf(row)))
    .map((row) => ({ row, box: row.getBoundingClientRect() }))
    .sort((a, b) => a.box.top - b.box.top);
}

function newTrackSpot(rows: readonly RowAt[], y: number): NewTrackSpot | null {
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last) return null;
  if (y >= last.box.bottom && y < last.box.bottom + last.box.height) return { beside: last, above: false };
  if (y < first.box.top && y >= first.box.top - first.box.height) return { beside: first, above: true };
  return null;
}

function trackLeft(row: HTMLElement): number {
  const track = row.querySelector<HTMLElement>(`.${timelineHost().classes.track}`);
  return (track ?? row).getBoundingClientRect().left;
}

function snappedStartMs(now: Session, clientX: number): number {
  const px = timelineHost().view.get().pxPerSecond;
  const deltaMs = ((clientX - now.startX) / px) * MS_PER_SECOND;
  const found = snappedDeltaMs(snapTargetsMs(now.clip.clipId), now.clip.startMs, now.clip.lengthMs, deltaMs, 'body');
  showSnapGuide(found.guideMs);
  return Math.max(0, now.clip.startMs + found.deltaMs);
}

function dropNewTrack(now: Session): void {
  now.newTrack?.remove();
  now.newTrack = null;
}

function showNewTrack(now: Session, { beside, above }: NewTrackSpot): DOMRect {
  const { box } = beside;
  const top = above ? box.top - box.height : box.bottom;
  if (!now.newTrack) {
    const lane = document.createElement('div');
    lane.dataset.testid = 'timeline-new-track';
    Object.assign(lane.style, {
      position: 'fixed',
      outline: '1px dashed var(--line)',
      background: 'var(--bg)',
      pointerEvents: 'none',
      zIndex: FLOAT_LAYER,
    });
    document.body.appendChild(lane);
    now.newTrack = lane;
  }
  Object.assign(now.newTrack.style, {
    left: `${box.left}px`,
    top: `${top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  return new DOMRect(box.left, top, box.width, box.height);
}

function placeGhost(now: Session, top: number, height: number, left: number, startMs: number): void {
  const px = timelineHost().view.get().pxPerSecond;
  if (!now.ghost) now.ghost = fixedCopy(now.block, GHOST_OPACITY);
  Object.assign(now.ghost.style, {
    left: `${left + (startMs / MS_PER_SECOND) * px}px`,
    top: `${top}px`,
    height: `${height}px`,
    zIndex: String(Number(FLOAT_LAYER) + 1),
  });
}

function hideGhost(now: Session): void {
  now.ghost?.remove();
  now.ghost = null;
  showSnapGuide(null);
}

function follow(now: Session, x: number, y: number): void {
  if (now.float)
    Object.assign(now.float.style, {
      left: `${x - now.grabX}px`,
      top: `${y - now.grabY}px`,
    });
  const rows = rowsAccepting(now);
  const under = rows.find(({ box }) => y >= box.top && y < box.bottom);
  if (under) {
    dropNewTrack(now);
    const startMs = snappedStartMs(now, x);
    const trackId = under.row.dataset.trackId ?? null;
    placeGhost(now, under.box.top, under.box.height, trackLeft(under.row), startMs);
    now.landing = { trackKind: trackKindOf(under.row), trackId, besideTrackId: trackId ?? '', above: false, startMs };
    return;
  }
  const spot = newTrackSpot(rows, y);
  if (spot) {
    const lane = showNewTrack(now, spot);
    const startMs = snappedStartMs(now, x);
    placeGhost(now, lane.top, lane.height, trackLeft(spot.beside.row), startMs);
    now.landing = {
      trackKind: trackKindOf(spot.beside.row),
      trackId: null,
      besideTrackId: spot.beside.row.dataset.trackId ?? '',
      above: spot.above,
      startMs,
    };
    return;
  }
  dropNewTrack(now);
  hideGhost(now);
  now.landing = null;
}

function begin(now: Session): void {
  now.started = true;
  now.block.style.opacity = HOME_OPACITY;
  now.float = fixedCopy(now.block, '1');
  if (now.touch) navigator.vibrate?.(HAPTIC_MS);
}

function finish(commit: boolean): void {
  const now = session;
  session = null;
  if (!now) return;
  window.clearTimeout(now.timer);
  now.block.style.opacity = '';
  now.float?.remove();
  hideGhost(now);
  dropNewTrack(now);
  if (commit && now.started && now.landing) now.host.land(now.clip, now.landing);
}

export function clipDragHeld(): boolean {
  return session !== null;
}

export function cancelClipDrag(): boolean {
  const active = session?.started === true;
  finish(false);
  return active;
}

function heldBlock(target: EventTarget | null): HTMLElement | null {
  const { scrubStop } = timelineHost();
  if (!(target instanceof Element) || target.closest(OWN_HANDLES)) return null;
  if (scrubStop && target.closest(scrubStop)) return null;
  return target.closest<HTMLElement>('[data-lane]');
}

export function useClipDrag(root: RefObject<HTMLElement>): void {
  useEffect(() => {
    const element = root.current;
    const host = timelineHost().clipDrag;
    if (!element || !host) return undefined;
    const down = (event: PointerEvent): void => {
      finish(false);
      if (event.button > 0) return;
      const block = heldBlock(event.target);
      const clip = block ? host.find(block) : null;
      if (!block || !clip) return;
      const box = block.getBoundingClientRect();
      const now: Session = {
        pointerId: event.pointerId,
        touch: event.pointerType === 'touch',
        host,
        root: element,
        block,
        clip,
        startX: event.clientX,
        startY: event.clientY,
        grabX: event.clientX - box.left,
        grabY: event.clientY - box.top,
        started: false,
        timer: 0,
        float: null,
        ghost: null,
        newTrack: null,
        landing: null,
      };
      if (now.touch)
        now.timer = window.setTimeout(() => {
          if (session !== now) return;
          begin(now);
          follow(now, now.startX, now.startY);
        }, LONG_PRESS_MS);
      session = now;
    };
    const move = (event: PointerEvent): void => {
      const now = session;
      if (!now || now.pointerId !== event.pointerId) return;
      if (!now.touch || now.started) event.stopPropagation();
      const far = Math.hypot(event.clientX - now.startX, event.clientY - now.startY);
      if (!now.started) {
        if (now.touch) {
          if (far > TOUCH_SLOP_PX) finish(false);
          return;
        }
        if (far <= START_DRAG_PX) return;
        begin(now);
      }
      event.preventDefault();
      follow(now, event.clientX, event.clientY);
    };
    const up = (event: PointerEvent): void => {
      if (session?.pointerId === event.pointerId) finish(true);
    };
    const cancel = (event: PointerEvent): void => {
      if (session?.pointerId === event.pointerId) finish(false);
    };
    const holdStill = (event: TouchEvent): void => {
      if (session?.started) event.preventDefault();
    };
    element.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', cancel, true);
    element.addEventListener('touchmove', holdStill, { passive: false });
    return () => {
      finish(false);
      element.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', cancel, true);
      element.removeEventListener('touchmove', holdStill);
    };
  }, [root]);
}
