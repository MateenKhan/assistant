import { type PointerEvent, useCallback } from 'react';
import { lastRowAbove, showDropTargets, timelineSecondsAt, trackRowAt } from '../../packages/timeline';
import styles from '../animate-view.module.css';
import { playSeconds } from '../animate-store';
import type { AnimateDraggable } from '../tools/animate-tool-row';
import { isTrackKind } from '../tracks/TrackRows';
import { placeInto } from '../tracks/track-sources';
import { addTrackBelow } from '../tracks/track-store';
import { screenLaneOf } from '../zelva-lane';

const DRAG_START_PX = 4;
const TIMELINE_SELECTOR = '[data-testid="animate-timeline"]';

const ACCEPTS_BY_LANE: Readonly<Partial<Record<string, readonly string[]>>> = {
  audio: ['audio'],
  events: undefined,
};

function acceptsOf(item: AnimateDraggable): readonly string[] | null {
  if (item.lane in ACCEPTS_BY_LANE) return ACCEPTS_BY_LANE[item.lane] ?? null;
  return [screenLaneOf(item.lane) ?? item.lane];
}

type Target = { readonly seconds: number; readonly kind: string | null; readonly trackId: string | null; readonly fresh: boolean };

function overTimeline(item: AnimateDraggable, clientX: number, clientY: number): Target | null {
  const under = document.elementFromPoint(clientX, clientY);
  const root = under?.closest<HTMLElement>(TIMELINE_SELECTOR);
  if (!root) return null;
  const seconds = timelineSecondsAt(clientX);
  if (seconds === null) return null;
  const accepts = acceptsOf(item);
  if (accepts === null) return { seconds, kind: null, trackId: null, fresh: false };
  const hit = trackRowAt(clientX, clientY);
  if (hit) return accepts.includes(hit.kind) ? { seconds, kind: hit.kind, trackId: hit.trackId, fresh: false } : null;
  const below = lastRowAbove(root, clientY, accepts);
  return below ? { seconds, kind: below.kind, trackId: below.trackId, fresh: true } : null;
}

function placeOn(item: AnimateDraggable, target: Target): void {
  const { kind, trackId } = target;
  if (kind === null || trackId === null || !isTrackKind(kind) || screenLaneOf(item.lane) !== null) {
    item.placeAt(target.seconds);
    return;
  }
  const into = target.fresh ? addTrackBelow(kind, trackId) : trackId;
  void placeInto(kind, into, () => item.placeAt(target.seconds));
}

function makeGhost(item: AnimateDraggable): HTMLDivElement {
  const ghost = document.createElement('div');
  ghost.className = styles.dragGhost;
  ghost.dataset.testid = `animate-drag-ghost-${item.id}`;
  ghost.textContent = item.name;
  document.body.appendChild(ghost);
  return ghost;
}

function moveGhost(ghost: HTMLDivElement, clientX: number, clientY: number, target: Target | null): void {
  const seconds = target?.seconds ?? null;
  ghost.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
  ghost.dataset.over = seconds === null ? 'false' : 'true';
  ghost.dataset.seconds = seconds === null ? '' : seconds.toFixed(2);
}

export function useTimelineDrop(): (item: AnimateDraggable, event: PointerEvent<HTMLElement>) => void {
  return useCallback((item: AnimateDraggable, event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const card = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    let ghost: HTMLDivElement | null = null;
    card.setPointerCapture(event.pointerId);
    const onMove = (move: globalThis.PointerEvent): void => {
      if (!ghost && Math.hypot(move.clientX - startX, move.clientY - startY) < DRAG_START_PX) return;
      if (!ghost) showDropTargets(acceptsOf(item));
      ghost ??= makeGhost(item);
      moveGhost(ghost, move.clientX, move.clientY, overTimeline(item, move.clientX, move.clientY));
    };
    const finish = (end: globalThis.PointerEvent, cancelled: boolean): void => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerup', onUp);
      card.removeEventListener('pointercancel', onCancel);
      if (ghost) {
        ghost.remove();
        showDropTargets(null);
        const target = cancelled ? null : overTimeline(item, end.clientX, end.clientY);
        if (target !== null) placeOn(item, target);
      } else if (!cancelled) item.placeAt(playSeconds());
    };
    const onUp = (end: globalThis.PointerEvent): void => finish(end, false);
    const onCancel = (end: globalThis.PointerEvent): void => finish(end, true);
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerup', onUp);
    card.addEventListener('pointercancel', onCancel);
  }, []);
}
