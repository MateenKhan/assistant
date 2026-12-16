import { create } from 'zustand';
import { afterFrames as afterLoopFrames } from '../components/frame-loop';
import { FOCUS_RELEASE_MS } from './focus-mode';
import { previewsOnThisDevice } from './preview-device';

export type PreviewHold = 'gesture' | 'hover';

export type PreviewSource = {
  take: () => unknown;
  restore: (snapshot: unknown) => void;
  differs: (snapshot: unknown) => boolean;
  same?: (a: unknown, b: unknown) => boolean;
  watch?: (listener: () => void) => () => void;
};

type PreviewState = {
  open: boolean;
  anchorId: string | null;
  gestures: number;
  hovers: number;
  changed: boolean;
};

const IDLE: PreviewState = { open: false, anchorId: null, gestures: 0, hovers: 0, changed: false };

export const usePreviewStore = create<PreviewState>(() => ({ ...IDLE }));

export const PREVIEW_ACTIONS_TESTID = 'preview-actions';

export function pressBelongsToPreview(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`[data-testid="${PREVIEW_ACTIONS_TESTID}"]`) !== null;
}

export type Taken = unknown[];

const sources: PreviewSource[] = [];
let snapshot: Taken | null = null;
let armed: { anchorId: string; snapshot: Taken } | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

const watchers = new Map<() => void, (() => void)[]>();

export function registerPreviewSource(source: PreviewSource): void {
  sources.push(source);
  for (const [listener, stops] of watchers) {
    const stop = source.watch?.(listener);
    if (stop) stops.push(stop);
  }
}

function takeAll(): Taken {
  return sources.map((source) => source.take());
}

function differsFrom(taken: Taken): boolean {
  return sources.some((source, i) => i < taken.length && source.differs(taken[i]));
}

function restoreAll(taken: Taken): void {
  sources.forEach((source, i) => {
    if (i < taken.length && source.differs(taken[i])) source.restore(taken[i]);
  });
}

export function markPreview(): Taken {
  return takeAll();
}

export function restorePreviewMark(mark: Taken): void {
  restoreAll(mark);
}

export function sameMarks(a: Taken, b: Taken): boolean {
  const shared = Math.min(a.length, b.length, sources.length);
  for (let i = 0; i < shared; i += 1) {
    const source = sources[i];
    if (!(source.same ? source.same(a[i], b[i]) : a[i] === b[i])) return false;
  }
  return true;
}

export function watchPreviewSources(listener: () => void): () => void {
  const stops = sources.flatMap((source) => (source.watch ? [source.watch(listener)] : []));
  watchers.set(listener, stops);
  return () => {
    watchers.delete(listener);
    stops.forEach((stop) => stop());
  };
}

function stopCloseTimer(): void {
  if (closeTimer === null) return;
  clearTimeout(closeTimer);
  closeTimer = null;
}

function differsNow(): boolean {
  return snapshot !== null && differsFrom(snapshot);
}

function close(): void {
  stopCloseTimer();
  snapshot = null;
  usePreviewStore.setState({ ...IDLE });
}

export function armPreview(anchorId: string): void {
  if (usePreviewStore.getState().open || !previewsOnThisDevice()) return;
  armed = { anchorId, snapshot: takeAll() };
}

export function disarmPreview(anchorId: string): void {
  if (armed?.anchorId === anchorId) armed = null;
}

export function beginPreview(anchorId: string, hold: PreviewHold = 'gesture'): void {
  if (!previewsOnThisDevice()) return;
  stopCloseTimer();
  const state = usePreviewStore.getState();
  if (!state.open) {
    const early = armed?.anchorId === anchorId ? armed.snapshot : null;
    snapshot = early ?? takeAll();
  }
  armed = null;
  usePreviewStore.setState({
    open: true,
    anchorId,
    gestures: state.gestures + (hold === 'gesture' ? 1 : 0),
    hovers: state.hovers + (hold === 'hover' ? 1 : 0),
    changed: state.open ? state.changed : false,
  });
}

export function updatePreview<T>(write: () => T): T {
  const result = write();
  if (usePreviewStore.getState().open && !usePreviewStore.getState().changed && differsNow()) {
    usePreviewStore.setState({ changed: true });
  }
  return result;
}

function settle(): void {
  const state = usePreviewStore.getState();
  if (!state.open || state.gestures > 0) return;
  const changed = state.changed || differsNow();
  if (changed !== state.changed) usePreviewStore.setState({ changed });
  if (changed || state.hovers > 0) return;
  if (closeTimer !== null) return;
  closeTimer = setTimeout(() => {
    closeTimer = null;
    const now = usePreviewStore.getState();
    if (!now.open || now.gestures > 0 || now.hovers > 0) return;
    if (now.changed || differsNow()) usePreviewStore.setState({ changed: true });
    else close();
  }, FOCUS_RELEASE_MS);
}

export function endPreview(hold: PreviewHold = 'gesture'): void {
  const state = usePreviewStore.getState();
  if (!state.open) return;
  usePreviewStore.setState({
    gestures: hold === 'gesture' ? Math.max(0, state.gestures - 1) : state.gestures,
    hovers: hold === 'hover' ? Math.max(0, state.hovers - 1) : state.hovers,
  });
  settle();
}

export function pickPreview<T>(anchorId: string, write: () => T): T {
  beginPreview(anchorId);
  const result = updatePreview(write);
  endPreview();
  return result;
}

export function applyPreview(): void {
  if (!usePreviewStore.getState().open) return;
  close();
}

export function cancelPreview(): void {
  if (!usePreviewStore.getState().open) return;
  if (snapshot !== null) restoreAll(snapshot);
  close();
}

export const useHeldStillStore = create<{ held: boolean }>(() => ({ held: false }));

export function beginHeldStill(): void {
  if (!useHeldStillStore.getState().held) useHeldStillStore.setState({ held: true });
}

export function endHeldStill(): void {
  if (useHeldStillStore.getState().held) useHeldStillStore.setState({ held: false });
}

export function gestureInFlight(): boolean {
  const preview = usePreviewStore.getState();
  return useHeldStillStore.getState().held || (preview.open && preview.gestures > 0);
}

export function watchGestureInFlight(listener: (inFlight: boolean) => void): () => void {
  const tell = (): void => listener(gestureInFlight());
  const stops = [useHeldStillStore.subscribe(tell), usePreviewStore.subscribe(tell)];
  return () => stops.forEach((stop) => stop());
}

export const BLOCK_CHECK_FRAMES_AFTER_RELEASE = 1;

export const LIGHT_RECOUNT_FRAMES_AFTER_RELEASE = 2;

export function afterFrames(frames: number, run: () => void): () => void {
  if (frames <= 0) {
    run();
    return () => undefined;
  }
  return afterLoopFrames(frames, run);
}

export function watchGestureSettled(framesAfterRelease: number, listener: (inFlight: boolean) => void): () => void {
  let cancel = (): void => undefined;
  let last = gestureInFlight();
  const stop = watchGestureInFlight((inFlight) => {
    if (inFlight === last) return;
    last = inFlight;
    cancel();
    if (inFlight) listener(true);
    else cancel = afterFrames(framesAfterRelease, () => listener(false));
  });
  return () => {
    stop();
    cancel();
  };
}

export function previewWaiting(state: PreviewState): boolean {
  return state.open && state.changed && state.gestures === 0;
}
