import { onFrame, type EventSettings, type ListedEvent } from './event-list-model';

export const MAX_OCCURRENCES_PER_ROW = 2000;
const HALF_FRAME = 0.5;

export type EventOccurrence = {
  readonly rowId: string;
  readonly kindId: string;
  readonly settings: EventSettings;
  readonly atSeconds: number;
  readonly turn: number;
};

export type RepeatContext = {
  readonly fps: number;
  readonly endSeconds: number;
  readonly beats: readonly number[];
};

function within(turn: number, count: number | null, seconds: number, endSeconds: number): boolean {
  if (turn >= MAX_OCCURRENCES_PER_ROW) return false;
  if (count !== null && turn >= count) return false;
  return turn === 0 || seconds <= endSeconds;
}

function everyTimes(start: number, everySeconds: number, count: number | null, endSeconds: number): number[] {
  const times: number[] = [];
  for (let turn = 0; within(turn, count, start + turn * everySeconds, endSeconds); turn += 1) times.push(start + turn * everySeconds);
  return times;
}

function beatTimes(start: number, beats: readonly number[], count: number | null, endSeconds: number, halfFrame: number): number[] {
  const times = [start];
  for (const beat of beats) {
    if (beat <= start + halfFrame) continue;
    if (!within(times.length, count, beat, endSeconds)) break;
    times.push(beat);
  }
  return times;
}

export function rowTimes(row: ListedEvent, context: RepeatContext): number[] {
  const { repeat } = row;
  if (repeat.kind === 'every' && repeat.everySeconds > 0) return everyTimes(row.atSeconds, repeat.everySeconds, repeat.count, context.endSeconds);
  if (repeat.kind === 'beat') return beatTimes(row.atSeconds, context.beats, repeat.count, context.endSeconds, HALF_FRAME / context.fps);
  return [row.atSeconds];
}

export function expandedEvents(rows: readonly ListedEvent[], context: RepeatContext): EventOccurrence[] {
  const out: EventOccurrence[] = [];
  for (const row of rows) {
    rowTimes(row, context).forEach((seconds, turn) => out.push({ rowId: row.id, kindId: row.kindId, settings: row.settings, atSeconds: onFrame(seconds, context.fps), turn }));
  }
  return out.sort((a, b) => a.atSeconds - b.atSeconds);
}
