import type { FocusEvent, MouseEvent, PointerEvent, ReactNode, RefObject } from 'react';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import styles from '../styles/kit.module.css';
import { onFrame } from './frame-loop';
import type { LeaseEnd, LeaseHost } from './tooltip-lease';
import {
  grantLease,
  LONG_PRESS_CLICK_MS,
  LONG_PRESS_MS,
  LONG_PRESS_SLOP_PX,
  leaseHolder,
  opensFor,
  opensForLongPress,
  pressLease,
  pumpLease,
  releaseLease,
  signalLease,
} from './tooltip-lease';

export type TipAlign = 'center' | 'start' | 'end';

export type TipSide = 'top' | 'bottom';

const TIP_MAX_PX = 340;
const TIP_FLOOR_PX = 132;

const EPS = 0.5;

const HOVER_DELAY_MS = 1000;

const TOUCH_FOCUS_MS = 400;

let lastInputWasTouch = false;

let lastTouchAt = 0;

const TOUCH_COMPAT_MOUSE_MS = 1500;

function isTouchCompatMouse(pointerType: string): boolean {
  return pointerType === 'mouse' && lastInputWasTouch && Date.now() - lastTouchAt < TOUCH_COMPAT_MOUSE_MS;
}

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (event) => {
      lastInputWasTouch = event.pointerType === 'touch';
      if (lastInputWasTouch) lastTouchAt = Date.now();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    () => {
      lastInputWasTouch = false;
    },
    true,
  );
}

const WARM_MS = 500;

let warmUntil = 0;

const IDLE_VALUES_BY_HOLDING_PROPERTY: Readonly<Record<string, readonly string[]>> = {
  transform: ['none', ''],
  perspective: ['none', ''],
  filter: ['none', ''],
  'backdrop-filter': ['none', ''],
};
const HOLDING_CONTAIN = /layout|paint|strict|content/;

function holdsFixedBoxes(o: CSSStyleDeclaration): boolean {
  if (Object.entries(IDLE_VALUES_BY_HOLDING_PROPERTY).some(([property, idle]) => !idle.includes(o.getPropertyValue(property)))) return true;
  return HOLDING_CONTAIN.test(o.getPropertyValue('contain')) || o.getPropertyValue('will-change').includes('transform');
}

function clipAncestors(el: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  let escaped = false;
  for (let n: HTMLElement | null = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n);
    if (escaped && !holdsFixedBoxes(o)) continue;
    escaped = o.position === 'fixed';
    if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
    found.push(n);
  }
  return found;
}

function clipBox(el: HTMLElement): { left: number; right: number } {
  let left = 0;
  let right = window.innerWidth;
  for (const n of clipAncestors(el)) {
    const r = n.getBoundingClientRect();
    left = Math.max(left, r.left + n.clientLeft);
    right = Math.min(right, r.left + n.clientLeft + n.clientWidth);
  }
  return { left, right };
}

function tipMaxWidth(host: HTMLElement): number {
  const { left, right } = clipBox(host);
  const room = right - left - 12;
  return Math.round(Math.max(TIP_FLOOR_PX, Math.min(TIP_MAX_PX, room)));
}

function anchorBox(tip: HTMLElement): HTMLElement | null {
  return (tip.offsetParent as HTMLElement | null) ?? tip.parentElement;
}

function leftFor(align: TipAlign, block: DOMRect, w: number): number {
  if (align === 'start') return block.left;
  if (align === 'end') return block.right - w;
  return block.left + block.width / 2 - w / 2;
}

type Placed = { align: TipAlign; shift: number };

function shiftInto(left: number, w: number, clip: { left: number; right: number }): number {
  return Math.max(Math.min(0, clip.right - (left + w)), clip.left - left);
}

function pickAlign(host: HTMLElement, tip: HTMLElement, prefer: readonly TipAlign[]): Placed | null {
  const block = anchorBox(tip);
  const w = tip.getBoundingClientRect().width;
  if (!block || w === 0) return null;
  const rect = block.getBoundingClientRect();
  const clip = clipBox(host);
  let best: TipAlign = prefer[0];
  let bestOver = Infinity;
  for (const align of prefer) {
    const left = leftFor(align, rect, w);
    const over = Math.max(0, clip.left - left, left + w - clip.right);
    if (over <= EPS) return { align, shift: 0 };
    if (over < bestOver) {
      bestOver = over;
      best = align;
    }
  }
  const shift = shiftInto(leftFor(best, rect, w), w, clip);
  return { align: best, shift: shift > 0 ? Math.ceil(shift) : Math.floor(shift) };
}

const FLOAT_HOST = '[data-tip-float]';
const FLOAT_GAP_PX = 6;
const FLOAT_EDGE_PX = 6;
const FLOAT_STYLES = ['position', 'inset', 'left', 'top', 'margin', 'translate', 'overflow'];

function floats(host: HTMLElement, tip: HTMLElement): boolean {
  return typeof tip.showPopover === 'function' && host.closest(FLOAT_HOST) !== null;
}

function floatTip(host: HTMLElement, tip: HTMLElement): void {
  tip.setAttribute('popover', 'manual');
  if (!tip.matches(':popover-open')) tip.showPopover();
  tip.style.setProperty('--tip-max', `${Math.max(TIP_FLOOR_PX, Math.min(TIP_MAX_PX, window.innerWidth - 2 * FLOAT_EDGE_PX))}px`);
  Object.assign(tip.style, { position: 'fixed', inset: 'auto', margin: '0', translate: 'none', overflow: 'visible' });
  const box = host.getBoundingClientRect();
  const size = tip.getBoundingClientRect();
  const above = box.top - FLOAT_GAP_PX - size.height;
  const below = box.bottom + FLOAT_GAP_PX;
  const fitsAbove = above >= FLOAT_EDGE_PX;
  const fitsBelow = below + size.height <= window.innerHeight - FLOAT_EDGE_PX;
  const goesAbove = host.dataset.side === 'top' ? fitsAbove || !fitsBelow : fitsAbove && !fitsBelow;
  const centred = box.left + box.width / 2 - size.width / 2;
  const left = Math.max(FLOAT_EDGE_PX, Math.min(window.innerWidth - size.width - FLOAT_EDGE_PX, centred));
  tip.style.setProperty('left', `${Math.round(left)}px`);
  tip.style.setProperty('top', `${Math.round(goesAbove ? above : below)}px`);
}

function sinkTip(tip: HTMLElement): void {
  if (!tip.hasAttribute('popover')) return;
  if (tip.matches(':popover-open')) tip.hidePopover();
  tip.removeAttribute('popover');
  for (const property of FLOAT_STYLES) tip.style.removeProperty(property);
}

export const PREFER_CENTRED: readonly TipAlign[] = ['center', 'start', 'end'];
export const PREFER_START: readonly TipAlign[] = ['start', 'end', 'center'];
export const PREFER_END: readonly TipAlign[] = ['end', 'start', 'center'];

export type TipHostProps = {
  className: string;
  'data-side': TipSide;
  'data-tip-align': TipAlign;
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onPointerCancel: () => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
};

function suppress(tip: HTMLElement): void {
  tip.style.setProperty('opacity', '0');
  tip.style.setProperty('visibility', 'hidden');
}

function dropAtOnce(tip: HTMLElement): void {
  tip.style.setProperty('transition-duration', '0s');
  suppress(tip);
}

function showNow(tip: HTMLElement): void {
  tip.style.removeProperty('transition-duration');
  tip.style.setProperty('transition-delay', '0s');
  tip.style.removeProperty('opacity');
  tip.style.removeProperty('visibility');
}

const HIDE_DELAY = '0s, 0s, 120ms';

function hide(tip: HTMLElement): void {
  tip.style.setProperty('transition-delay', HIDE_DELAY);
  tip.style.setProperty('opacity', '0');
  tip.style.setProperty('visibility', 'hidden');
}

const RELEASE_MAX_MS = 140;

let watching = false;
let stopWatchFrame: (() => void) | null = null;

function settleWatch(): void {
  if (leaseHolder() !== null) return;
  stopWatch();
}

function onPress(event: Event): void {
  pressLease(event.target);
  settleWatch();
}

function scrollsOnlyItsOwnText(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

function onScroll(event: Event): void {
  if (scrollsOnlyItsOwnText(event.target)) return;
  signalLease('scrolled');
  settleWatch();
}

function onWindowBlur(): void {
  signalLease('blurred');
  settleWatch();
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  signalLease('dismissed');
  settleWatch();
}

function tick(): void {
  pumpLease();
  if (leaseHolder() === null) stopWatch();
}

function startWatch(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  document.addEventListener('pointerdown', onPress, true);
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('blur', onWindowBlur);
  document.addEventListener('keydown', onKeyDown, true);
  stopWatchFrame = onFrame(tick);
}

function stopWatch(): void {
  if (!watching) return;
  watching = false;
  document.removeEventListener('pointerdown', onPress, true);
  window.removeEventListener('scroll', onScroll, true);
  window.removeEventListener('blur', onWindowBlur);
  document.removeEventListener('keydown', onKeyDown, true);
  stopWatchFrame?.();
  stopWatchFrame = null;
}

function leaseHostFor(host: HTMLElement): LeaseHost {
  return {
    alive: () => host.isConnected,
    frame: () => {
      const r = host.getBoundingClientRect();
      const box = host.parentElement?.getBoundingClientRect();
      const own = [r.left, r.top, r.width, r.height];
      return box ? [...own, box.left, box.top, box.width, box.height] : own;
    },
    owns: (target) => target instanceof Node && host.contains(target),
  };
}

function isKeyboardFocus(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.matches !== 'function') return true;
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

export function useTooltip({
  className,
  side = 'bottom',
  prefer = PREFER_CENTRED,
}: {
  className: string;
  side?: TipSide;
  prefer?: readonly TipAlign[];
}): { host: TipHostProps; tipRef: RefObject<HTMLSpanElement> } {
  const tipRef = useRef<HTMLSpanElement>(null);
  const [align, setAlign] = useState<TipAlign>(prefer[0]);

  const watcher = useRef<ResizeObserver | null>(null);

  const unwatchClip = useCallback(() => {
    watcher.current?.disconnect();
    watcher.current = null;
  }, []);

  const measure = useCallback(() => {
    const tip = tipRef.current;
    const host = tip?.parentElement;
    if (!tip || !host) return;
    tip.style.setProperty('display', 'block');
    if (floats(host, tip)) {
      floatTip(host, tip);
      return;
    }
    tip.style.setProperty('--tip-max', `${tipMaxWidth(host)}px`);
    const next = pickAlign(host, tip, prefer);
    if (!next) return;
    tip.style.setProperty('--tip-shift', `${next.shift}px`);
    host.dataset.tipAlign = next.align;
    setAlign(next.align);
    if (watcher.current || typeof ResizeObserver === 'undefined') return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      measure();
    });
    for (const n of clipAncestors(host)) observer.observe(n);
    watcher.current = observer;
  }, [prefer]);

  const timer = useRef<number | undefined>(undefined);
  const shown = useRef(false);
  const touchedAt = useRef(0);
  const release = useRef<number | undefined>(undefined);
  const hold = useRef<number | undefined>(undefined);
  const heldAt = useRef<{ x: number; y: number } | null>(null);
  const awaitingMouseMove = useRef(false);
  const held = useRef(0);

  const dropHold = useCallback(() => {
    if (hold.current !== undefined) {
      clearTimeout(hold.current);
      hold.current = undefined;
    }
    heldAt.current = null;
  }, []);

  const cancel = useCallback(() => {
    if (timer.current !== undefined) {
      clearTimeout(timer.current);
      timer.current = undefined;
    }
    if (release.current !== undefined) {
      clearTimeout(release.current);
      release.current = undefined;
    }
  }, []);

  const end = useCallback(
    (_reason: LeaseEnd) => {
      cancel();
      const tip = tipRef.current;
      tip?.parentElement?.removeAttribute('data-tip-open');
      if (tip) {
        hide(tip);
        release.current = window.setTimeout(() => {
          release.current = undefined;
          tip.style.removeProperty('--tip-max');
          tip.style.removeProperty('--tip-shift');
          tip.style.removeProperty('display');
          sinkTip(tip);
          unwatchClip();
        }, RELEASE_MAX_MS);
      }
      if (shown.current) warmUntil = Date.now() + WARM_MS;
      shown.current = false;
    },
    [cancel, unwatchClip],
  );

  const reveal = useCallback(() => {
    cancel();
    const tip = tipRef.current;
    const host = tip?.parentElement;
    if (!tip || !host) return;
    showNow(tip);
    host.dataset.tipOpen = 'true';
    shown.current = true;
    grantLease(leaseHostFor(host), end);
    startWatch();
  }, [cancel, end]);

  const close = useCallback(() => {
    releaseLease(end);
    end('released');
    settleWatch();
  }, [end]);

  const onPointerEnter = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      cancel();
      const tip = tipRef.current;
      if (!tip) return;
      if (isTouchCompatMouse(event.pointerType)) {
        suppress(tip);
        awaitingMouseMove.current = true;
        timer.current = window.setTimeout(() => {
          if (awaitingMouseMove.current) return;
          measure();
          reveal();
        }, HOVER_DELAY_MS);
        return;
      }
      if (!opensFor(event.pointerType)) {
        touchedAt.current = Date.now();
        close();
        dropAtOnce(tip);
        if (opensForLongPress(event.pointerType)) {
          dropHold();
          held.current = 0;
          heldAt.current = { x: event.clientX, y: event.clientY };
          hold.current = window.setTimeout(() => {
            hold.current = undefined;
            heldAt.current = null;
            measure();
            held.current = Date.now();
            reveal();
          }, LONG_PRESS_MS);
        }
        return;
      }
      dropHold();
      measure();
      if (Date.now() < warmUntil) {
        reveal();
        return;
      }
      suppress(tip);
      timer.current = window.setTimeout(reveal, HOVER_DELAY_MS);
    },
    [cancel, close, dropHold, measure, reveal],
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse') awaitingMouseMove.current = false;
      const from = heldAt.current;
      if (hold.current === undefined || !from) return;
      if (Math.abs(event.clientX - from.x) > LONG_PRESS_SLOP_PX || Math.abs(event.clientY - from.y) > LONG_PRESS_SLOP_PX) {
        dropHold();
      }
    },
    [dropHold],
  );

  const onPointerLeave = useCallback(() => {
    dropHold();
    if (held.current !== 0) return;
    close();
  }, [close, dropHold]);

  const onPointerCancel = useCallback(() => {
    dropHold();
    held.current = 0;
    close();
  }, [close, dropHold]);

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    if (held.current === 0) return;
    const fresh = Date.now() - held.current < LONG_PRESS_CLICK_MS;
    held.current = 0;
    if (!fresh) return;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const onContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
    if (hold.current === undefined && held.current === 0) return;
    event.preventDefault();
  }, []);

  const onFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (held.current !== 0) return;
      if (Date.now() - touchedAt.current < TOUCH_FOCUS_MS || lastInputWasTouch) {
        if (tipRef.current) suppress(tipRef.current);
        return;
      }
      measure();
      if (isKeyboardFocus(event.target)) reveal();
    },
    [measure, reveal],
  );

  const onBlur = useCallback(() => {
    const host = tipRef.current?.parentElement;
    if (host?.matches(':hover')) return;
    close();
  }, [close]);

  useEffect(
    () => () => {
      cancel();
      dropHold();
      held.current = 0;
      releaseLease(end);
      settleWatch();
      unwatchClip();
    },
    [cancel, dropHold, end, unwatchClip],
  );

  return {
    host: {
      className: `${className} ${styles.tipHost}`,
      'data-side': side,
      'data-tip-align': align,
      onPointerEnter,
      onPointerLeave,
      onPointerCancel,
      onPointerMove,
      onClickCapture,
      onContextMenu,
      onFocus,
      onBlur,
    },
    tipRef,
  };
}

export const Tooltip = forwardRef<HTMLSpanElement, { className?: string; children: ReactNode }>(function Tooltip(
  { className, children },
  ref,
) {
  return (
    <span ref={ref} className={className ? `${styles.tip} ${className}` : styles.tip} aria-hidden="true">
      {children}
    </span>
  );
});

export function TipList({
  items,
  testId,
  itemTestId,
}: Readonly<{
  items: readonly string[];
  testId?: string;
  itemTestId?: (index: number) => string;
}>): JSX.Element {
  return (
    <ul className={styles.treeTipList} data-testid={testId}>
      {items.map((item, i) => (
        <li key={item} data-testid={itemTestId?.(i)}>
          {item}
        </li>
      ))}
    </ul>
  );
}
