import type { DrumHits } from '../drums/drum-hits';
import type { Punch } from '../drums/punch';

export type BeatEdits = { readonly on: boolean; readonly added: readonly number[]; readonly removed: readonly number[]; readonly drums?: DrumHits; readonly punch?: Punch };

export type SoundSpan = { readonly startMs: number; readonly lengthMs: number; readonly inMs: number; readonly rate: number };

export const BEATS_OFF: BeatEdits = { on: false, added: [], removed: [] };
export const SAME_MARK_MS = 1;
export const ON_MARK_MS = 40;

const sameMark = (one: number, other: number): boolean => Math.abs(one - other) <= SAME_MARK_MS;

const byTime = (one: number, other: number): number => one - other;

export function shownBeats(found: readonly number[], edits: BeatEdits): number[] {
  const removed = [...edits.removed].sort(byTime);
  const kept = removed.length === 0 ? [...found] : found.filter((beat) => !sameMark(removed[nearestIndex(removed, beat)], beat));
  return edits.added.length === 0 ? kept : [...kept, ...edits.added].sort(byTime);
}

export function filmMsOfSource(span: SoundSpan, sourceMs: number): number {
  return span.startMs + (sourceMs - span.inMs) / span.rate;
}

export function sourceMsOfFilm(span: SoundSpan, filmMs: number): number {
  return span.inMs + (filmMs - span.startMs) * span.rate;
}

export function firstAtOrAfter(sorted: readonly number[], value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function marksInSpan(beats: readonly number[], span: SoundSpan): number[] {
  const fromMs = span.inMs;
  const toMs = span.inMs + span.lengthMs * span.rate;
  const marks: number[] = [];
  for (let index = firstAtOrAfter(beats, fromMs); index < beats.length && beats[index] <= toMs; index += 1) marks.push(filmMsOfSource(span, beats[index]));
  return marks;
}

export function nearestIndex(sorted: readonly number[], value: number): number {
  if (sorted.length === 0) return -1;
  const after = Math.min(sorted.length - 1, firstAtOrAfter(sorted, value));
  const before = Math.max(0, after - 1);
  return Math.abs(sorted[before] - value) <= Math.abs(sorted[after] - value) ? before : after;
}

function withoutMark(list: readonly number[], sourceMs: number): number[] {
  return list.filter((each) => !sameMark(each, sourceMs));
}

export function withMarkRemoved(edits: BeatEdits, found: readonly number[], sourceMs: number): BeatEdits {
  const wasAdded = edits.added.some((each) => sameMark(each, sourceMs));
  if (wasAdded) return { ...edits, added: withoutMark(edits.added, sourceMs) };
  const wasFound = found.some((each) => sameMark(each, sourceMs));
  return wasFound ? { ...edits, removed: [...edits.removed, sourceMs] } : edits;
}

export function withMarkAdded(edits: BeatEdits, found: readonly number[], sourceMs: number): BeatEdits {
  const rounded = Math.round(sourceMs);
  const restored = edits.removed.some((each) => sameMark(each, rounded) && found.some((beat) => sameMark(beat, rounded)));
  if (restored) return { ...edits, removed: withoutMark(edits.removed, rounded) };
  return { ...edits, added: [...edits.added, rounded].sort(byTime) };
}

export function withMarkMoved(edits: BeatEdits, found: readonly number[], fromSourceMs: number, toSourceMs: number): BeatEdits {
  return withMarkAdded(withMarkRemoved(edits, found, fromSourceMs), found, toSourceMs);
}

export function beatsSwitched(edits: BeatEdits | undefined): BeatEdits {
  return { ...(edits ?? BEATS_OFF), on: !(edits?.on ?? false) };
}

export function beatsFoundAgain(edits: BeatEdits | undefined): BeatEdits {
  return { ...edits, on: edits?.on ?? true, added: [], removed: [] };
}

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function restoredBeats(saved: unknown): BeatEdits | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const value = saved as { readonly on?: unknown; readonly added?: unknown; readonly removed?: unknown };
  if (typeof value.on !== 'boolean') return undefined;
  const added = Array.isArray(value.added) ? value.added.filter(isTime).sort(byTime) : [];
  const removed = Array.isArray(value.removed) ? value.removed.filter(isTime) : [];
  return { on: value.on, added, removed };
}
