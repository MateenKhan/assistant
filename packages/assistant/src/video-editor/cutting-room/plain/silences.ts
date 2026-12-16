import { MIN_CLIP_MS, type Clip, type Edit, type PlacedClip, type TakeClip } from '../model/timeline';
import { findItem, withVideoLayer } from '../model/tracks';
import { silence, type AudioSignal, type Span } from './hyperframes/audio-measures';

export const SILENCE_THRESHOLD_DB = -35;
export const SILENCE_MIN_MS = 600;
export const SILENCE_MARGIN_MS = 200;
const KEPT_PIECE_MIN_MS = 200;
export const KEPT_MIN_MS = Math.max(KEPT_PIECE_MIN_MS, MIN_CLIP_MS);
const MS_PER_SECOND = 1000;

export type SourceRange = { readonly fromMs: number; readonly toMs: number };

export function quietStretches(signal: AudioSignal): Span[] {
  return silence(signal, SILENCE_THRESHOLD_DB, SILENCE_MIN_MS);
}

export function keptRanges(quiet: readonly Span[], inMs: number, outMs: number): SourceRange[] {
  const cuts: SourceRange[] = [];
  for (const span of quiet) {
    const startMs = Math.max(inMs, span.start * MS_PER_SECOND);
    const endMs = Math.min(outMs, span.end * MS_PER_SECOND);
    if (endMs - startMs < SILENCE_MIN_MS) continue;
    const fromMs = startMs <= inMs ? inMs : startMs + SILENCE_MARGIN_MS;
    const toMs = endMs >= outMs ? outMs : endMs - SILENCE_MARGIN_MS;
    if (toMs > fromMs) cuts.push({ fromMs, toMs });
  }
  const kept: SourceRange[] = [];
  let at = inMs;
  for (const cut of cuts) {
    if (cut.fromMs > at) kept.push({ fromMs: at, toMs: cut.fromMs });
    at = Math.max(at, cut.toMs);
  }
  if (outMs > at) kept.push({ fromMs: at, toMs: outMs });
  return kept.filter((range) => range.toMs - range.fromMs >= KEPT_MIN_MS);
}

function partsOf<T extends TakeClip>(clip: T, kept: readonly SourceRange[], newId: () => string): T[] {
  return (clip.reversed ? [...kept].reverse() : kept).map((range, index) => ({ ...clip, id: index === 0 ? clip.id : newId(), inMs: range.fromMs, outMs: range.toMs }));
}

function sameRange(clip: TakeClip, kept: readonly SourceRange[]): boolean {
  return kept.length === 1 && kept[0].fromMs === clip.inMs && kept[0].toMs === clip.outMs;
}

export function withoutSilences(edit: Edit, itemId: string, kept: readonly SourceRange[], newId: () => string): Edit {
  const place = findItem(edit, itemId);
  if (!place || place.kind !== 'video' || place.item.kind !== 'take' || kept.length === 0 || sameRange(place.item, kept)) return edit;
  if (place.main) {
    const clips: Clip[] = [...edit.clips];
    clips.splice(place.index, 1, ...partsOf(place.item, kept, newId));
    return { ...edit, clips };
  }
  const placed = place.item as PlacedClip & TakeClip;
  let startMs = placed.startMs;
  const parts = partsOf(placed, kept, newId).map((part) => {
    const shifted = { ...part, startMs };
    startMs += (part.outMs - part.inMs) / part.speed;
    return shifted;
  });
  return withVideoLayer(edit, place.trackId, (items) => items.flatMap((each, index) => (index === place.index ? parts : [each])));
}

export function removedMs(clip: TakeClip, kept: readonly SourceRange[]): number {
  const keptMs = kept.reduce((sum, range) => sum + range.toMs - range.fromMs, 0);
  return (clip.outMs - clip.inMs - keptMs) / clip.speed;
}
