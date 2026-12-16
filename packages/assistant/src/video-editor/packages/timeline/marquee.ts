import { type RefObject, useEffect } from 'react';
import { afterFrames } from '../../components/frameLoop';
import { type TimelineHost, timelineHost } from './host-port';

/** Selecting several clips: a box dragged over empty track space, and Shift-click on a clip, as in Premiere. */

export type MarqueeItem = { readonly kind: string; readonly clipId: string; readonly key: number | null };

export type MarqueeHost = {
  readonly items: () => readonly MarqueeItem[];
  /** Replaces the selection. */
  readonly set: (items: readonly MarqueeItem[]) => void;
  readonly toggle: (item: MarqueeItem) => void;
  readonly clear: () => void;
  readonly has: (item: MarqueeItem) => boolean;
  readonly count: () => number;
  readonly subscribe: (listener: () => void) => () => void;
};

export type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

const BLOCK_SELECTOR = '[data-lane]';
const PICKED_ATTRIBUTE = 'data-marquee-picked';
const STYLE_ID = 'timeline-marquee-style';
const PICKED_STYLE = `[${PICKED_ATTRIBUTE}] { outline: 2px solid #4ea1ff; outline-offset: -2px; box-shadow: 0 0 0 1px rgba(78, 161, 255, 0.35); }`;

export function itemOf(block: HTMLElement, host: TimelineHost = timelineHost()): MarqueeItem | null {
  const found = host.clipDrag?.find(block);
  if (!found) return null;
  const key = Number(block.dataset.blockKey ?? Number.NaN);
  return { kind: found.kind, clipId: found.clipId, key: Number.isFinite(key) ? key : null };
}

export function sameItem(a: MarqueeItem, b: MarqueeItem): boolean {
  return a.kind === b.kind && a.clipId === b.clipId;
}

/** The selection a box makes: what it touches, plus what was picked before it when Shift was held. */
export function boxSelection(before: readonly MarqueeItem[], touched: readonly MarqueeItem[]): MarqueeItem[] {
  return [...before, ...touched.filter((item) => !before.some((each) => sameItem(each, item)))];
}

function overlaps(a: Box, b: DOMRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** Every clip whose block the box touches. Boxes are in screen pixels. */
export function itemsInBox(root: HTMLElement, box: Box): MarqueeItem[] {
  const host = timelineHost();
  const items: MarqueeItem[] = [];
  for (const block of root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)) {
    if (!overlaps(box, block.getBoundingClientRect())) continue;
    const item = itemOf(block, host);
    if (item && !items.some((each) => each.kind === item.kind && each.clipId === item.clipId)) items.push(item);
  }
  return items;
}

function showPicked(root: HTMLElement, marquee: MarqueeHost): void {
  const host = timelineHost();
  for (const block of root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)) {
    const item = itemOf(block, host);
    const picked = item !== null && marquee.has(item);
    if (picked !== block.hasAttribute(PICKED_ATTRIBUTE)) block.toggleAttribute(PICKED_ATTRIBUTE, picked);
  }
}

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PICKED_STYLE;
  document.head.appendChild(style);
}

/**
 * Keeps the picked clips outlined while the timeline redraws, and handles Shift-click (add or take away a clip) and a
 * plain click on a clip outside the selection (the selection ends, and that clip is selected as before).
 */
export function useMarqueePicks(root: RefObject<HTMLElement>): void {
  useEffect(() => {
    const marquee = timelineHost().marquee;
    const element = root.current;
    if (!marquee || !element) return undefined;
    ensureStyle();
    let stopFrame: (() => void) | null = null;
    const refresh = (): void => {
      stopFrame?.();
      stopFrame = afterFrames(1, () => {
        stopFrame = null;
        showPicked(element, marquee);
      });
    };
    const stopStore = marquee.subscribe(refresh);
    const observer = new MutationObserver(refresh);
    observer.observe(element, { childList: true, subtree: true });
    let swallowClick = false;
    const swallow = (event: MouseEvent): void => {
      if (!swallowClick) return;
      // mousedown and mouseup of the same press are held back too; the click ends it.
      if (event.type === 'click') swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const press = (event: PointerEvent): void => {
      if (event.button !== 0 || !(event.target instanceof Element) || !element.contains(event.target)) return;
      const block = event.target.closest<HTMLElement>(BLOCK_SELECTOR);
      if (!block || event.target.closest('[data-edge]')) return;
      const item = itemOf(block);
      if (!item) return;
      if (event.shiftKey) {
        // Shift-click adds or takes away; it neither drags nor opens the clip.
        event.preventDefault();
        event.stopPropagation();
        // The click that follows would select this clip alone; it is swallowed too.
        swallowClick = true;
        marquee.toggle(item);
        return;
      }
      if (marquee.count() > 0 && !marquee.has(item)) marquee.clear();
    };
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('click', swallow, true);
    window.addEventListener('mousedown', swallow, true);
    window.addEventListener('mouseup', swallow, true);
    refresh();
    return () => {
      stopFrame?.();
      stopStore();
      observer.disconnect();
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('click', swallow, true);
      window.removeEventListener('mousedown', swallow, true);
      window.removeEventListener('mouseup', swallow, true);
    };
  }, [root]);
}
