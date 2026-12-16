import { letterCount } from './caption-words';

export const NO_WORD = -1;

export function wordTurnEnds(words: readonly string[], lengthMs: number): Float64Array {
  const letters = words.map(letterCount);
  const total = letters.reduce((sum, count) => sum + count, 0);
  const ends = new Float64Array(words.length);
  let reached = 0;
  letters.forEach((count, index) => {
    reached += count;
    ends[index] = total > 0 ? (lengthMs * reached) / total : lengthMs;
  });
  if (ends.length > 0) ends[ends.length - 1] = lengthMs;
  return ends;
}

export function turnAt(ends: Float64Array, lengthMs: number, localMs: number): number {
  if (ends.length === 0 || !(lengthMs > 0) || !(localMs >= 0) || localMs >= lengthMs) return NO_WORD;
  let low = 0;
  let high = ends.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (ends[middle] <= localMs) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function highlightedWord(words: readonly string[], lengthMs: number, localMs: number): number {
  return turnAt(wordTurnEnds(words, lengthMs), lengthMs, localMs);
}
