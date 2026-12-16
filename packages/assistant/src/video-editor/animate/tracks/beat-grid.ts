import { useAnimateAudio } from '../rows/audio-store';
import { filmBeatsMs, useAnimateBeats } from '../rows/beats-store';

const MS_PER_SECOND = 1000;
export const BEAT_MIN_GAP_PX = 6;

export function beatTimesMs(): readonly number[] {
  if (!useAnimateBeats.getState().shown) return [];
  return filmBeatsMs(useAnimateAudio.getState().clips);
}

export function everyNthBeatMs(beatsMs: readonly number[], every: number, offset = 0): number[] {
  const step = Math.max(1, Math.round(every));
  return beatsMs.filter((_, index) => index >= offset && (index - offset) % step === 0);
}

export function thinnedBeatsMs(beatsMs: readonly number[], pxPerSecond: number, minGapPx = BEAT_MIN_GAP_PX): number[] {
  const kept: number[] = [];
  let lastPx = Number.NEGATIVE_INFINITY;
  for (const beat of beatsMs) {
    const px = (beat / MS_PER_SECOND) * pxPerSecond;
    if (px - lastPx < minGapPx) continue;
    kept.push(beat);
    lastPx = px;
  }
  return kept;
}

function nearestIndex(sorted: readonly number[], value: number): number {
  let low = 0;
  let high = sorted.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  if (low > 0 && Math.abs(sorted[low - 1] - value) <= Math.abs(sorted[low] - value)) return low - 1;
  return low;
}

export function nearestBeatMs(sorted: readonly number[], ms: number): number | null {
  if (sorted.length === 0) return null;
  return sorted[nearestIndex(sorted, ms)];
}
