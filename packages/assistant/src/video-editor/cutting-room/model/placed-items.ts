import { audioDurationMs, clipDurationMs, EMPTY_EDIT, MIN_CLIP_MS, NO_FADE_MS, splitClip, trimClipBy, withFadesFitted, type AudioClip, type Clip, type Edge, type PlacedClip } from './timeline';

import { withKeyframesShifted } from './piece-keyframes';

export type Span = { readonly id: string; readonly startMs: number; readonly endMs: number };

export function placedEndMs(item: PlacedClip): number {
  return item.startMs + clipDurationMs(item);
}

export function audioItemEndMs(clip: AudioClip): number {
  return clip.startMs + audioDurationMs(clip);
}

export function placedSpan(item: PlacedClip): Span {
  return { id: item.id, startMs: item.startMs, endMs: placedEndMs(item) };
}

export function audioSpan(clip: AudioClip): Span {
  return { id: clip.id, startMs: clip.startMs, endMs: audioItemEndMs(clip) };
}

export function overlapsAny(spans: readonly Span[], span: Span): boolean {
  return spans.some((other) => other.id !== span.id && other.startMs < span.endMs && span.startMs < other.endMs);
}

export function placed(clip: Clip, startMs: number): PlacedClip {
  return { ...clip, startMs: Math.max(0, startMs) };
}

export function unplaced(item: PlacedClip): Clip {
  const { startMs: _startMs, ...clip } = item;
  return clip as Clip;
}

export function trimPlacedBy(item: PlacedClip, edge: Edge, deltaMs: number): PlacedClip {
  if (edge === 'end') return { ...trimClipBy(item, 'end', deltaMs), startMs: item.startMs };
  const trimmed = trimClipBy(item, 'start', Math.max(deltaMs, -item.startMs));
  const shiftMs = clipDurationMs(item) - clipDurationMs(trimmed);
  return { ...withKeyframesShifted(trimmed, -shiftMs), startMs: item.startMs + shiftMs };
}

export function splitPlaced(item: PlacedClip, localMs: number, newId: string): [PlacedClip, PlacedClip] | null {
  const parts = splitClip({ ...EMPTY_EDIT, clips: [item] }, item.id, localMs, newId).clips;
  if (parts.length !== 2) return null;
  const [first, second] = parts;
  return [placed(first, item.startMs), placed(withKeyframesShifted(second, -clipDurationMs(first)), item.startMs + clipDurationMs(first))];
}

export function splitAudioItem(clip: AudioClip, localMs: number, newId: string): [AudioClip, AudioClip] | null {
  if (localMs < MIN_CLIP_MS || audioDurationMs(clip) - localMs < MIN_CLIP_MS) return null;
  const at = clip.inMs + localMs;
  const first = withFadesFitted({ ...clip, outMs: at, fadeOutMs: NO_FADE_MS });
  const second = withFadesFitted({ ...clip, id: newId, inMs: at, startMs: clip.startMs + localMs, fadeInMs: NO_FADE_MS });
  return [first, second];
}

export function insertedByStart<T extends { readonly startMs: number }>(items: readonly T[], item: T): T[] {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (items[middle].startMs <= item.startMs) low = middle + 1;
    else high = middle;
  }
  const next = [...items];
  next.splice(low, 0, item);
  return next;
}
