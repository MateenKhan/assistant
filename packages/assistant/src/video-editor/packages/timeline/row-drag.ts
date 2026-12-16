import { type RefObject, useEffect } from 'react';
import { timelineHost } from './host-port';

const START_DRAG_PX = 4;
const TOUCH_SLOP_PX = 8;
const LONG_PRESS_MS = 350;
const HAPTIC_MS = 10;
const GHOST_OPACITY = '0.35';
const HOME_OPACITY = '0.3';
const FLOAT_LAYER = '10';
const GHOST_LAYER = '9';
const GAP_EASE = 'transform 120ms ease';
const ROW_SELECTOR = '[data-row-key]';
const ROW_MARKS = ['data-testid', 'data-row-key', 'data-track-kind', 'data-track-id'];
const OWN_CONTROLS = 'button, input, select, textarea, [data-scrub-stop]';

type RowBox = {
  readonly row: HTMLElement;
  readonly top: number;
  readonly height: number;
};

type RowDrag = {
  readonly pointerId: number;
  readonly touch: boolean;
  readonly view: HTMLElement;
  readonly rows: readonly RowBox[];
  readonly heldAt: number;
  readonly startY: number;
  readonly grabY: number;
  started: boolean;
  timer: number;
  float: HTMLElement | null;
  ghost: HTMLElement | null;
  slot: number | null;
};

let drag: RowDrag | null = null;

function viewTop(view: HTMLElement): number {
  return view.getBoundingClientRect().top + view.clientTop - view.scrollTop;
}

function rowCopy(now: RowDrag, opacity: string, layer: string): HTMLElement {
  const { row, height } = now.rows[now.heldAt];
  const viewLeft = now.view.getBoundingClientRect().left + now.view.clientLeft;
  const frame = document.createElement('div');
  const copy = row.cloneNode(true) as HTMLElement;
  for (const one of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) for (const mark of ROW_MARKS) one.removeAttribute(mark);
  Object.assign(copy.style, {
    width: `${row.getBoundingClientRect().width}px`,
    marginLeft: `${row.getBoundingClientRect().left - viewLeft}px`,
    opacity: '1',
    transform: 'none',
  });
  Object.assign(frame.style, {
    position: 'absolute',
    width: `${now.view.clientWidth}px`,
    height: `${height}px`,
    overflow: 'hidden',
    opacity,
    pointerEvents: 'none',
    zIndex: layer,
    background: 'var(--bg)',
  });
  frame.setAttribute('aria-hidden', 'true');
  frame.appendChild(copy);
  now.view.appendChild(frame);
  return frame;
}

function placeCopy(now: RowDrag, copy: HTMLElement, top: number): void {
  const { view } = now;
  const lowest = view.scrollTop + view.clientHeight - now.rows[now.heldAt].height;
  copy.style.top = `${Math.max(view.scrollTop, Math.min(lowest, top))}px`;
  copy.style.left = `${view.scrollLeft}px`;
}

function shown(row: HTMLElement): boolean {
  return row.getClientRects().length > 0 && row.getBoundingClientRect().height > 0;
}

function slotAt(now: RowDrag, y: number): number {
  return now.rows.filter((one) => one.top + one.height / 2 < y).length;
}

function openGap(now: RowDrag): void {
  const gap = now.rows[now.heldAt].height;
  now.rows.forEach((one, index) => {
    const pushed = now.slot !== null && index >= now.slot;
    one.row.style.transform = pushed ? `translateY(${gap}px)` : '';
  });
}

function gapTop(now: RowDrag, slot: number): number {
  const last = now.rows[now.rows.length - 1];
  return slot < now.rows.length ? now.rows[slot].top : last.top + last.height;
}

function follow(now: RowDrag, clientX: number, clientY: number): void {
  const box = now.view.getBoundingClientRect();
  const inside = clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
  const y = clientY - viewTop(now.view);
  if (now.float) placeCopy(now, now.float, y - now.grabY);
  const slot = inside ? slotAt(now, y) : null;
  const stays = slot === null || slot === now.heldAt || slot === now.heldAt + 1;
  now.slot = stays ? null : slot;
  openGap(now);
  if (now.slot === null) {
    now.ghost?.remove();
    now.ghost = null;
    return;
  }
  if (!now.ghost) now.ghost = rowCopy(now, GHOST_OPACITY, GHOST_LAYER);
  placeCopy(now, now.ghost, gapTop(now, now.slot));
}

function begin(now: RowDrag): void {
  now.started = true;
  for (const one of now.rows) one.row.style.transition = GAP_EASE;
  now.rows[now.heldAt].row.style.opacity = HOME_OPACITY;
  now.float = rowCopy(now, '1', FLOAT_LAYER);
  if (now.touch) navigator.vibrate?.(HAPTIC_MS);
}

function finish(commit: boolean): void {
  const now = drag;
  drag = null;
  if (!now) return;
  window.clearTimeout(now.timer);
  now.float?.remove();
  now.ghost?.remove();
  for (const one of now.rows) Object.assign(one.row.style, { transition: '', transform: '', opacity: '' });
  if (!commit || !now.started || now.slot === null) return;
  const key = now.rows[now.heldAt].row.dataset.rowKey;
  const before = now.rows[now.slot]?.row.dataset.rowKey ?? null;
  if (key) timelineHost().rowDrag?.move(key, before);
}

export function cancelRowDrag(): boolean {
  const active = drag?.started === true;
  finish(false);
  return active;
}

export function rowDragHeld(): boolean {
  return drag !== null;
}

function heldRow(target: EventTarget | null, headerClass: string): HTMLElement | null {
  if (!(target instanceof Element) || target.closest(OWN_CONTROLS)) return null;
  const header = target.closest(`.${headerClass}`);
  return header?.closest<HTMLElement>(ROW_SELECTOR) ?? null;
}

function measured(view: HTMLElement): RowBox[] {
  const top = viewTop(view);
  return [...view.querySelectorAll<HTMLElement>(ROW_SELECTOR)]
    .filter(shown)
    .map((row) => {
      const box = row.getBoundingClientRect();
      return { row, top: box.top - top, height: box.height };
    })
    .sort((a, b) => a.top - b.top);
}

export function useRowDrag(root: RefObject<HTMLElement>): void {
  useEffect(() => {
    const element = root.current;
    const host = timelineHost();
    if (!element || !host.rowDrag) return undefined;
    const down = (event: PointerEvent): void => {
      finish(false);
      if (event.button > 0) return;
      const row = heldRow(event.target, host.classes.laneHeader);
      if (!row) return;
      const rows = measured(element);
      const heldAt = rows.findIndex((one) => one.row === row);
      if (heldAt < 0 || rows.length < 2) return;
      const now: RowDrag = {
        pointerId: event.pointerId,
        touch: event.pointerType === 'touch',
        view: element,
        rows,
        heldAt,
        startY: event.clientY,
        grabY: event.clientY - viewTop(element) - rows[heldAt].top,
        started: false,
        timer: 0,
        float: null,
        ghost: null,
        slot: null,
      };
      if (now.touch)
        now.timer = window.setTimeout(() => {
          if (drag !== now) return;
          begin(now);
          follow(now, event.clientX, now.startY);
        }, LONG_PRESS_MS);
      drag = now;
    };
    const move = (event: PointerEvent): void => {
      const now = drag;
      if (!now || now.pointerId !== event.pointerId) return;
      const far = Math.abs(event.clientY - now.startY);
      if (!now.started) {
        if (now.touch) {
          if (far > TOUCH_SLOP_PX) finish(false);
          return;
        }
        if (far <= START_DRAG_PX) return;
        begin(now);
      }
      event.stopPropagation();
      follow(now, event.clientX, event.clientY);
    };
    const up = (event: PointerEvent): void => {
      if (drag?.pointerId === event.pointerId) finish(true);
    };
    const cancel = (event: PointerEvent): void => {
      if (drag?.pointerId === event.pointerId) finish(false);
    };
    const holdStill = (event: TouchEvent): void => {
      if (drag?.started) event.preventDefault();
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
