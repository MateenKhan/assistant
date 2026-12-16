import { useSyncExternalStore } from 'react';

export type PointerKind = 'fine' | 'coarse';

const COARSE_QUERY = '(pointer: coarse), (hover: none)';

let seen: PointerKind | null = null;
let published: PointerKind | null = null;
let publishArmed = false;
const listeners = new Set<() => void>();

export function pointerKindOf(pointerType: string | null | undefined): PointerKind {
  return pointerType === 'mouse' ? 'fine' : 'coarse';
}

function seed(): PointerKind {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'fine';
  return window.matchMedia(COARSE_QUERY).matches ? 'coarse' : 'fine';
}

function publish(): void {
  publishArmed = false;
  if (published === seen) return;
  published = seen;
  listeners.forEach((notify) => notify());
}

function publishAfterPress(): void {
  if (publishArmed) return;
  publishArmed = true;
  const done = (): void => {
    window.removeEventListener('pointerup', done, true);
    window.removeEventListener('pointercancel', done, true);
    setTimeout(publish, 0);
  };
  window.addEventListener('pointerup', done, true);
  window.addEventListener('pointercancel', done, true);
}

function record(event: PointerEvent): void {
  const kind = pointerKindOf(event.pointerType);
  if (kind === seen) return;
  seen = kind;
  publishAfterPress();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', record, { capture: true, passive: true });
}

export function currentPointerKind(): PointerKind {
  return seen ?? seed();
}

export function devicePointerKind(): PointerKind {
  return seed();
}

function snapshot(): PointerKind {
  return published ?? seed();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function usePointerKind(): PointerKind {
  return useSyncExternalStore(subscribe, snapshot, () => 'fine');
}
