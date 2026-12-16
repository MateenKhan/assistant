import { useEffect } from 'react';
import { type ComposerTrack, useComposer } from '../packages/composer';
import { type TextTrack, useAnimateText } from '../packages/text';
import { type EventLoop } from './events/loop-model';
import { replaceLoops, useEventLoops } from './events/loop-store';
import { addHistoryPart, historyParts } from './history-parts';
import type { AudioClip } from './legacy/cutting-room/model/timeline';
import { revivedClips, storedClips } from './media/clip-history';
import { keptTakes } from './media/media-takes';
import { useAnimateAudio } from './rows/audio-store';
import { useSoundSettings } from './sound/sound-settings';
import type { VolumeLine } from './sound/volume-line';
import { restoreTracks, useTracks } from './tracks/track-store';
import { useVideoClips, type VideoClip } from './video-clips';
import { keyOf } from '../cutting-room/storage/storage-keys';

const HISTORY_LIMIT = 100;
const SETTLE_MS = 250;
const KEEP_MS = 1000;
const KEPT_STEPS = 20;
const RESUME_WINDOW_MS = 8000;
const KEPT_KEY = 'animate-history-parts';

type Snapshot = Readonly<Record<string, unknown>>;

addHistoryPart({
  name: 'clips',
  kept: true,
  stored: storedClips,
  revived: revivedClips,
  read: () => useVideoClips.getState().clips,
  write: (value) => useVideoClips.setState({ clips: value as readonly VideoClip[] }),
  subscribe: (listener) => useVideoClips.subscribe(listener),
});
addHistoryPart({
  name: 'music',
  kept: false,
  read: () => useComposer.getState().tracks,
  write: (value) => useComposer.setState({ tracks: value as ComposerTrack[] }),
  subscribe: (listener) => useComposer.subscribe(listener),
});
addHistoryPart({
  name: 'audio',
  kept: true,
  read: () => useAnimateAudio.getState().clips,
  write: (value) => useAnimateAudio.setState({ clips: value as AudioClip[] }),
  subscribe: (listener) => useAnimateAudio.subscribe(listener),
});
addHistoryPart({
  name: 'lines',
  kept: true,
  read: () => useSoundSettings.getState().lines,
  write: (value) => useSoundSettings.setState({ lines: value as Record<string, VolumeLine> }),
  subscribe: (listener) => useSoundSettings.subscribe(listener),
});
addHistoryPart({
  name: 'text',
  kept: true,
  read: () => useAnimateText.getState().textTracks,
  write: (value) => useAnimateText.setState({ textTracks: value as TextTrack[] }),
  subscribe: (listener) => useAnimateText.subscribe(listener),
});
addHistoryPart({
  name: 'tracks',
  kept: true,
  read: () => useTracks.getState(),
  write: restoreTracks,
  subscribe: (listener) => useTracks.subscribe(listener),
});
addHistoryPart({
  name: 'loops',
  kept: true,
  read: () => useEventLoops.getState().loops,
  write: (value) => replaceLoops((value as EventLoop[] | undefined) ?? []),
  subscribe: (listener) => useEventLoops.subscribe(listener),
});

function snapshotNow(): Snapshot {
  return Object.fromEntries(historyParts().map((part) => [part.name, part.read()]));
}

function same(a: Snapshot, b: Snapshot): boolean {
  return historyParts().every((part) => (part.same ?? Object.is)(a[part.name], b[part.name]));
}

type Kept = {
  readonly settled: Snapshot;
  readonly past: readonly Snapshot[];
  readonly future: readonly Snapshot[];
};

const past: Snapshot[] = [];
const future: Snapshot[] = [];
let settled: Snapshot | null = null;
let restoring = false;
let resumeUntilMs = 0;
let keepTimer: ReturnType<typeof setTimeout> | null = null;

function coreOf(snapshot: Snapshot): Snapshot {
  return Object.fromEntries(
    historyParts()
      .filter((part) => part.kept)
      .map((part) => [part.name, part.stored ? part.stored(snapshot[part.name]) : snapshot[part.name]]),
  );
}

function keepHistory(): void {
  if (keepTimer !== null) clearTimeout(keepTimer);
  keepTimer = null;
  if (!settled) return;
  const kept: Kept = {
    settled: coreOf(settled),
    past: past.slice(-KEPT_STEPS).map(coreOf),
    future: future.slice(-KEPT_STEPS).map(coreOf),
  };
  try {
    sessionStorage.setItem(keyOf(KEPT_KEY), JSON.stringify(kept));
  } catch {
    return;
  }
}

function keptHistory(): Kept | null {
  try {
    const text = sessionStorage.getItem(keyOf(KEPT_KEY));
    const kept = text === null ? null : (JSON.parse(text) as Kept);
    return kept && Array.isArray(kept.past) && Array.isArray(kept.future) ? kept : null;
  } catch {
    return null;
  }
}

function keepSoon(): void {
  if (keepTimer !== null) clearTimeout(keepTimer);
  keepTimer = setTimeout(keepHistory, KEEP_MS);
}

function keepIfWaiting(): void {
  if (keepTimer !== null) keepHistory();
}

function revivedStep(core: Snapshot, now: Snapshot): Snapshot | null {
  const step: Record<string, unknown> = { ...now };
  for (const part of historyParts()) {
    if (!part.kept || !(part.name in core)) continue;
    const value = part.revived ? part.revived(core[part.name], now[part.name]) : core[part.name];
    if (value === undefined) return null;
    step[part.name] = value;
  }
  return step;
}

function revivedSteps(cores: readonly Snapshot[], now: Snapshot): Snapshot[] {
  const steps: Snapshot[] = [];
  for (let at = cores.length - 1; at >= 0; at -= 1) {
    const step = revivedStep(cores[at], now);
    if (!step) break;
    steps.unshift(step);
  }
  return steps;
}

function resumeHistory(now: Snapshot): boolean {
  const kept = keptHistory();
  if (!kept || JSON.stringify(kept.settled) !== JSON.stringify(coreOf(now))) return false;
  past.length = 0;
  future.length = 0;
  past.push(...revivedSteps(kept.past, now));
  future.push(...revivedSteps(kept.future, now));
  return true;
}

function restore(snapshot: Snapshot): void {
  restoring = true;
  const parts = historyParts();
  for (const part of parts) {
    const value = snapshot[part.name];
    if (value !== undefined && !(part.same ?? Object.is)(part.read(), value)) part.write(value);
  }
  for (const part of parts) part.after?.();
  settled = snapshotNow();
  restoring = false;
  resumeUntilMs = 0;
  keepHistory();
}

export function undoAnimate(): boolean {
  const previous = past.pop();
  if (!previous || !settled) return false;
  future.push(settled);
  restore(previous);
  return true;
}

export function redoAnimate(): boolean {
  const next = future.pop();
  if (!next || !settled) return false;
  past.push(settled);
  restore(next);
  return true;
}

function follow(): () => void {
  settled = snapshotNow();
  const fresh = past.length === 0 && future.length === 0;
  resumeUntilMs = fresh && keptHistory() !== null && !resumeHistory(settled) ? performance.now() + RESUME_WINDOW_MS : 0;
  if (resumeUntilMs > 0) void keptTakes();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const changed = (): void => {
    if (restoring || timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      const now = snapshotNow();
      const resuming = performance.now() < resumeUntilMs;
      if (resuming && resumeHistory(now)) {
        resumeUntilMs = 0;
        settled = now;
        return;
      }
      if (settled && !same(now, settled)) {
        past.push(settled);
        if (past.length > HISTORY_LIMIT) past.shift();
        future.length = 0;
      }
      settled = now;
      if (!resuming) keepSoon();
    }, SETTLE_MS);
  };
  const stops = historyParts().map((part) => part.subscribe(changed));
  window.addEventListener('pagehide', keepIfWaiting);
  return () => {
    for (const stop of stops) stop();
    if (timer !== null) clearTimeout(timer);
    window.removeEventListener('pagehide', keepIfWaiting);
    keepIfWaiting();
  };
}

export function useAnimateHistory(): void {
  useEffect(() => {
    // Ctrl+Z and Ctrl+Shift+Z run through the timeline's keyboard shortcuts (undo, redo).
    return follow();
  }, []);
}
