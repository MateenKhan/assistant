import { NO_REPEAT, roundedSeconds, type EventRepeat } from './event-repeat';

export { NO_REPEAT, roundedSeconds, TIME_DECIMALS, type EventRepeat } from './event-repeat';
export const MS_PER_SECOND = 1000;
export const UNTIL_THE_END = null;

export type EventSettings = Readonly<Record<string, string>>;

export type RepeatKind = EventRepeat['kind'];

export type ListedEvent = {
  readonly id: string;
  readonly atSeconds: number;
  readonly kindId: string;
  readonly settings: EventSettings;
  readonly repeat: EventRepeat;
};

export const DEFAULT_EVERY_SECONDS = 1;
export const MIN_EVERY_SECONDS = 0.001;
export const REPEAT_KINDS: readonly RepeatKind[] = ['none', 'every', 'beat'];

const NEAR_FRAME = 1e-9;

export function frameAt(seconds: number, fps: number): number {
  return Math.max(0, Math.round(seconds * fps - NEAR_FRAME));
}

export function secondsOfFrame(frame: number, fps: number): number {
  return frame / fps;
}

export function onFrame(seconds: number, fps: number): number {
  return secondsOfFrame(frameAt(seconds, fps), fps);
}

export function byTime(a: ListedEvent, b: ListedEvent): number {
  return a.atSeconds - b.atSeconds;
}

export function sortedByTime(rows: readonly ListedEvent[]): ListedEvent[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => byTime(a.row, b.row) || a.index - b.index)
    .map(({ row }) => row);
}

function changed(rows: readonly ListedEvent[], id: string, change: (row: ListedEvent) => ListedEvent): ListedEvent[] {
  return rows.map((row) => (row.id === id ? change(row) : row));
}

export function withRow(rows: readonly ListedEvent[], row: ListedEvent): ListedEvent[] {
  return [...rows, row];
}

export function withoutRow(rows: readonly ListedEvent[], id: string): ListedEvent[] {
  return rows.filter((row) => row.id !== id);
}

export function duplicated(rows: readonly ListedEvent[], id: string, newId: string): ListedEvent[] {
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return [...rows];
  const copy = { ...rows[index], id: newId };
  return [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)];
}

export function retimedRow(rows: readonly ListedEvent[], id: string, atSeconds: number): ListedEvent[] {
  return changed(rows, id, (row) => ({ ...row, atSeconds: roundedSeconds(atSeconds) }));
}

export function nudged(rows: readonly ListedEvent[], id: string, frames: number, fps: number): ListedEvent[] {
  return changed(rows, id, (row) => ({ ...row, atSeconds: roundedSeconds(secondsOfFrame(Math.max(0, frameAt(row.atSeconds, fps) + frames), fps)) }));
}

export function nearestBeat(beats: readonly number[], seconds: number): number | null {
  let best: number | null = null;
  for (const beat of beats) if (best === null || Math.abs(beat - seconds) < Math.abs(best - seconds)) best = beat;
  return best;
}

export function snappedToBeat(rows: readonly ListedEvent[], id: string, beats: readonly number[]): ListedEvent[] {
  return changed(rows, id, (row) => {
    const beat = nearestBeat(beats, row.atSeconds);
    return beat === null ? row : { ...row, atSeconds: roundedSeconds(beat) };
  });
}

export function withSettings(rows: readonly ListedEvent[], id: string, settings: EventSettings): ListedEvent[] {
  return changed(rows, id, (row) => ({ ...row, settings }));
}

export function withRepeat(rows: readonly ListedEvent[], id: string, repeat: EventRepeat): ListedEvent[] {
  return changed(rows, id, (row) => ({ ...row, repeat }));
}

export function nextRepeat(repeat: EventRepeat, hasBeats: boolean): EventRepeat {
  if (repeat.kind === 'none') return { kind: 'every', everySeconds: DEFAULT_EVERY_SECONDS, count: UNTIL_THE_END };
  if (repeat.kind === 'every' && hasBeats) return { kind: 'beat', count: repeat.count };
  return NO_REPEAT;
}

export function repeatCountOf(repeat: EventRepeat): number | null {
  return repeat.kind === 'none' ? 1 : repeat.count;
}

export function withCount(repeat: EventRepeat, count: number | null): EventRepeat {
  if (repeat.kind === 'none') return repeat;
  const kept = count === null || !Number.isFinite(count) || count < 1 ? UNTIL_THE_END : Math.round(count);
  return { ...repeat, count: kept };
}

export function withEverySeconds(repeat: EventRepeat, everySeconds: number): EventRepeat {
  if (repeat.kind !== 'every') return repeat;
  return { ...repeat, everySeconds: Math.max(MIN_EVERY_SECONDS, roundedSeconds(everySeconds)) };
}
