import type { ShotSegment } from '../../camera-kit/shots/library/sequence';
import { useFilmEvents } from '../../camera-screen/film-events-store';
import { inSequence, useShotLibrary } from '../../camera-screen/shot-library-store';
import { shiftEvents, shotBlocks, toPlan, toWall } from '../animate-actions';
import { playSequence } from '../legacy/watch/watch-replay';
import { cameraTrackOf, shotKeyOf } from './camera-tracks';
import { assignClip } from './track-store';

const LEAST_HOLD_SECONDS = 0.01;
const MS_PER_SECOND = 1000;

type Placed = { readonly key: number; readonly startS: number; readonly seconds: number };

function landedLine(others: readonly Placed[], moved: Placed, wantedS: number): Placed[] {
  const centre = wantedS + moved.seconds / 2;
  const at = others.filter((other) => other.startS + other.seconds / 2 < centre).length;
  const line = [...others.slice(0, at), { ...moved, startS: Math.max(0, wantedS) }, ...others.slice(at)];
  let free = 0;
  return line.map((one) => {
    const startS = Math.max(one.startS, free);
    free = startS + one.seconds;
    return { key: one.key, startS, seconds: one.seconds };
  });
}

function withHolds(segments: ReadonlyMap<number, ShotSegment>, line: readonly Placed[]): ShotSegment[] {
  let free = 0;
  return line.flatMap((one) => {
    const segment = segments.get(one.key);
    if (!segment) return [];
    const hold = toPlan(one.startS - free);
    free = one.startS + one.seconds;
    const { holdBeforeSeconds: _gone, ...rest } = segment;
    return [hold >= LEAST_HOLD_SECONDS ? { ...rest, holdBeforeSeconds: hold } : rest];
  });
}

function eventsWithin(fromS: number, toS: number): number[] {
  return useFilmEvents
    .getState()
    .events.filter((event) => {
      const atS = toWall(event.atSeconds);
      return atS >= fromS && atS < toS;
    })
    .map((event) => event.id);
}

export function shotSpanMs(clipId: string): { startMs: number; lengthMs: number } | null {
  const key = shotKeyOf(clipId);
  const block = key === null || !inSequence(useShotLibrary.getState().sequence) ? undefined : shotBlocks().find((one) => one.key === key);
  return block ? { startMs: block.startS * MS_PER_SECOND, lengthMs: block.seconds * MS_PER_SECOND } : null;
}

export function placeShot(clipId: string, trackId: string, startMs: number): void {
  const key = shotKeyOf(clipId);
  const { sequence } = useShotLibrary.getState();
  if (key === null || !inSequence(sequence)) return;
  const blocks = shotBlocks();
  const moved = blocks.find((block) => block.key === key);
  if (!moved) return;
  const fromTrack = cameraTrackOf(key);
  const others = blocks.filter((block) => block.key !== key);
  const onTrack = (id: string): Placed[] => others.filter((block) => cameraTrackOf(block.key) === id);
  const line = landedLine(onTrack(trackId), moved, startMs / MS_PER_SECOND);
  const lines = fromTrack === trackId ? [line] : [onTrack(fromTrack), line];
  const segments = new Map(sequence.map((segment) => [segment.key, segment] as const));
  const changed = new Map(lines.flatMap((each) => withHolds(segments, each)).map((segment) => [segment.key, segment] as const));
  const landed = changed.get(key);
  if (!landed) return;
  const kept = sequence.filter((segment) => segment.key !== key).map((segment) => changed.get(segment.key) ?? segment);
  const at = line.findIndex((one) => one.key === key);
  const before = line[at - 1];
  const after = line[at + 1];
  const home = sequence.findIndex((segment) => segment.key === key);
  const index = before
    ? kept.findIndex((segment) => segment.key === before.key) + 1
    : after
      ? kept.findIndex((segment) => segment.key === after.key)
      : Math.min(kept.length, home);
  const riding = eventsWithin(moved.startS, moved.startS + moved.seconds);
  const byS = line[at].startS - moved.startS;
  useShotLibrary.setState({ sequence: [...kept.slice(0, index), landed, ...kept.slice(index)] });
  if (byS !== 0 && riding.length > 0) shiftEvents(riding, byS);
  if (trackId === fromTrack) playSequence();
  else assignClip(clipId, trackId);
}
