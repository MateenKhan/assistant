import { useEffect } from 'react';
import { onFrame } from '../../components/frame-loop';
import { cancelClipDrag } from './clip-drag';
import { type TimelineHost, timelineHost } from './host-port';
import { cancelRowDrag } from './row-drag';
import { actionFor, comboOf, openShortcuts, useShortcuts } from './shortcut-map';
import { LANE_HEADER_PX } from './timeline-size';

const MS_PER_SECOND = 1000;
const FRAMES_PER_SECOND = 30;
const FRAME_MS = MS_PER_SECOND / FRAMES_PER_SECOND;
const BIG_STEP_FRAMES = 5;
const EDGE_SLOP_MS = 1;
const MAX_SHUTTLE = 8;
const OPEN_MENU_SELECTOR = '[role="menu"]';

type KeyAction = (host: TimelineHost) => boolean;

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

function run(action: (() => unknown) | null | undefined): boolean {
  if (!action) return false;
  action();
  return true;
}

let backwards: { rate: number; stop: () => void; last: number } | null = null;

function stopBackwards(): void {
  backwards?.stop();
  backwards = null;
}

function rollBackwards(host: TimelineHost): void {
  if (!backwards) return;
  backwards.stop = onFrame((now) => {
    if (!backwards) return;
    const elapsed = now - backwards.last;
    backwards.last = now;
    const at = host.view.get().playMs - elapsed * backwards.rate;
    host.moves.seekMs(Math.max(0, at));
    if (at <= 0) stopBackwards();
  });
}

function pause(host: TimelineHost): void {
  stopBackwards();
  if (host.view.get().playing) host.moves.togglePlay();
}

function shuttleLeft(host: TimelineHost): boolean {
  if (host.view.get().playing) host.moves.togglePlay();
  if (backwards) backwards.rate = Math.min(MAX_SHUTTLE, backwards.rate * 2);
  else {
    backwards = { rate: 1, stop: () => undefined, last: performance.now() };
    rollBackwards(host);
  }
  return true;
}

function shuttleRight(host: TimelineHost): boolean {
  stopBackwards();
  if (host.view.get().playing) return run(host.shortcuts?.faster) || true;
  host.shortcuts?.normalRate?.();
  host.moves.togglePlay();
  return true;
}

function stepFrames(host: TimelineHost, frames: number): boolean {
  pause(host);
  host.moves.seekMs(Math.max(0, host.view.get().playMs + frames * FRAME_MS));
  return true;
}

function goToEdge(host: TimelineHost, sign: 1 | -1): boolean {
  const now = host.view.get().playMs;
  const points = host.shortcuts?.editPointsMs?.() ?? host.snap.edgesMs(null);
  const edges = [0, host.view.get().lengthMs, ...points].sort((a, b) => a - b);
  const target = sign > 0 ? edges.find((ms) => ms > now + EDGE_SLOP_MS) : [...edges].reverse().find((ms) => ms < now - EDGE_SLOP_MS);
  if (target === undefined) return true;
  pause(host);
  host.moves.seekMs(target);
  return true;
}

function escape(host: TimelineHost): boolean {
  if (backwards) {
    stopBackwards();
    return true;
  }
  if (cancelClipDrag() || cancelRowDrag()) return true;
  if (document.querySelector(OPEN_MENU_SELECTOR) !== null) return false;
  const { toolMode, pick } = host.view.get();
  if (toolMode === 'razor') host.view.patch({ toolMode: 'select' });
  else if (pick) host.view.patch({ pick: null });
  else if (!host.edits.deselect?.()) host.edits.escape();
  return true;
}

const ACTIONS: Readonly<Record<string, KeyAction>> = {
  play: (host) => {
    if (backwards) {
      stopBackwards();
      return true;
    }
    return run(host.moves.togglePlay);
  },
  'shuttle-left': shuttleLeft,
  'shuttle-stop': (host) => {
    pause(host);
    return true;
  },
  'shuttle-right': shuttleRight,
  'frame-back': (host) => stepFrames(host, -1),
  'frame-forward': (host) => stepFrames(host, 1),
  'five-back': (host) => stepFrames(host, -BIG_STEP_FRAMES),
  'five-forward': (host) => stepFrames(host, BIG_STEP_FRAMES),
  'prev-edit': (host) => goToEdge(host, -1),
  'next-edit': (host) => goToEdge(host, 1),
  'go-start': (host) => {
    pause(host);
    host.moves.seekMs(0);
    return true;
  },
  'go-end': (host) => {
    pause(host);
    host.moves.seekMs(host.view.get().lengthMs);
    return true;
  },
  loop: (host) => run(host.shortcuts?.loop),
  'watch-slower': (host) => run(host.shortcuts?.slower),
  'watch-faster': (host) => run(host.shortcuts?.faster),
  'select-tool': (host) => run(() => host.view.patch({ toolMode: 'select' })),
  'razor-tool': (host) => run(() => host.view.patch({ toolMode: 'razor' })),
  'add-edit': (host) => run(host.edits.split),
  delete: (host) => run(host.edits.removeSelection),
  duplicate: (host) => run(host.edits.duplicate),
  undo: (host) => run(host.edits.undo),
  redo: (host) => run(host.edits.redo),
  copy: (host) => run(host.edits.copy),
  cut: (host) => run(host.edits.cut),
  paste: (host) => run(host.edits.paste),
  deselect: (host) => run(host.edits.deselect),
  snap: (host) => run(() => host.view.patch({ snap: !host.view.get().snap })),
  escape,
  'zoom-in': (host) => run(() => host.moves.zoomBy(host.moves.zoomStep)),
  'zoom-out': (host) => run(() => host.moves.zoomBy(1 / host.moves.zoomStep)),
  'zoom-fit': (host) => run(() => host.moves.zoomToFit(LANE_HEADER_PX)),
  'save-film': (host) => run(host.shortcuts?.saveFilm),
  'open-film': (host) => run(host.shortcuts?.openFilm),
  export: (host) => run(host.shortcuts?.exportFilm),
  shortcuts: () => run(() => openShortcuts(!useShortcuts.getState().open)),
};

const MODAL_LAYER = '[aria-modal="true"]';

function anotherDialogIsOpen(): boolean {
  return !useShortcuts.getState().open && document.querySelector(MODAL_LAYER) !== null;
}

function onKey(event: KeyboardEvent): void {
  if (useShortcuts.getState().open && useShortcuts.getState().listening !== null) return;
  if (anotherDialogIsOpen()) return;
  const host = timelineHost();
  if (typing(event.target) || event.isComposing || host.edits.ownsKey(event)) return;
  const combo = comboOf(event);
  const id = combo === null ? null : actionFor(combo);
  if (id === null) return;
  if (useShortcuts.getState().open && id !== 'shortcuts' && id !== 'escape') return;
  if (id === 'escape' && useShortcuts.getState().open) {
    openShortcuts(false);
  } else {
    const action = ACTIONS[id];
    if (!action || !action(host)) return;
  }
  event.preventDefault();
  event.stopPropagation();
}

export function useTimelineShortcuts(): void {
  useEffect(() => {
    window.addEventListener('keydown', onKey, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      stopBackwards();
    };
  }, []);
}
