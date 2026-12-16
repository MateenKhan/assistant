export const DRUM_PATTERN_IDS = ['every', 'bar', 'between', 'other'] as const;
export type DrumPattern = (typeof DRUM_PATTERN_IDS)[number];

export type BeatGrid = { readonly beatsMs: readonly number[]; readonly downbeatsMs: readonly number[] };

type PatternRow = { readonly id: DrumPattern; readonly name: string; readonly hits: (grid: BeatGrid) => number[] };

const HALF = 2;
const EVERY_OTHER = 2;

function betweenBeats(beats: readonly number[]): number[] {
  const hits: number[] = [];
  for (let index = 1; index < beats.length; index += 1) hits.push((beats[index - 1] + beats[index]) / HALF);
  return hits;
}

export const DRUM_PATTERNS: readonly PatternRow[] = [
  { id: 'every', name: 'Every beat', hits: (grid) => [...grid.beatsMs] },
  { id: 'bar', name: 'First of each bar', hits: (grid) => [...grid.downbeatsMs] },
  { id: 'between', name: 'Between beats', hits: (grid) => betweenBeats(grid.beatsMs) },
  { id: 'other', name: 'Every other beat', hits: (grid) => grid.beatsMs.filter((_, index) => index % EVERY_OTHER === 0) },
];

const PATTERN_OF: ReadonlyMap<DrumPattern, PatternRow> = new Map(DRUM_PATTERNS.map((row) => [row.id, row]));

export function isDrumPattern(value: unknown): value is DrumPattern {
  return typeof value === 'string' && PATTERN_OF.has(value as DrumPattern);
}

export function hitTimes(pattern: DrumPattern, grid: BeatGrid): number[] {
  return (PATTERN_OF.get(pattern) ?? DRUM_PATTERNS[0]).hits(grid);
}
