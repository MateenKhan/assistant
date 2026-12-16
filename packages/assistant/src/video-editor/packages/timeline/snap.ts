import { timelineHost } from './host-port';

const MS_PER_SECOND = 1000;
const HAPTIC_TICK_MS = 8;

export type SnapEdge = 'body' | 'start' | 'end';

export type Snapped = {
  readonly deltaMs: number;
  readonly guideMs: number | null;
};

type GuideSink = (atS: number | null) => void;

let guideSink: GuideSink = () => undefined;

export function provideSnapGuide(sink: GuideSink): () => void {
  guideSink = sink;
  return () => {
    if (guideSink === sink) guideSink = () => undefined;
  };
}

export function showSnapGuide(atMs: number | null): void {
  guideSink(atMs === null ? null : atMs / MS_PER_SECOND);
}

export function snapOn(): boolean {
  return timelineHost().view.get().snap;
}

export function snapTargetsMs(exceptId: string | null): number[] {
  if (!snapOn()) return [];
  const { view, snap } = timelineHost();
  return [view.get().playMs, ...snap.edgesMs(exceptId), ...snap.beatsMs()];
}

export function snappedDeltaMs(targets: readonly number[], startMs: number, lengthMs: number, deltaMs: number, edge: SnapEdge): Snapped {
  let best: Snapped = { deltaMs, guideMs: null };
  let bestGap = timelineHost().snap.gapMs;
  const tryEdge = (edgeMs: number): void => {
    const moved = edgeMs + deltaMs;
    for (const target of targets) {
      const gap = Math.abs(target - moved);
      if (gap < bestGap) {
        bestGap = gap;
        best = { deltaMs: target - edgeMs, guideMs: target };
      }
    }
  };
  if (edge !== 'end') tryEdge(startMs);
  if (edge !== 'start') tryEdge(startMs + lengthMs);
  return best;
}

export type PlayLineSnapper = {
  readonly at: (seconds: number) => number;
  readonly end: () => void;
};

export function playLineSnapper(extraMs: readonly number[] = []): PlayLineSnapper {
  const { snap } = timelineHost();
  const targets = snapOn() ? [...extraMs, ...snap.edgesMs(null), ...snap.beatsMs()] : [];
  let stuckMs: number | null = null;
  return {
    at: (seconds) => {
      const snapped = snappedDeltaMs(targets, seconds * MS_PER_SECOND, 0, 0, 'start');
      const guide = snapped.guideMs;
      if (guide !== null && guide !== stuckMs) navigator.vibrate?.(HAPTIC_TICK_MS);
      stuckMs = guide;
      showSnapGuide(guide);
      return guide === null ? seconds : guide / MS_PER_SECOND;
    },
    end: () => {
      stuckMs = null;
      showSnapGuide(null);
    },
  };
}
