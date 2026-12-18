import type { Hit } from './top-k';

export interface RankedList {
  hits: readonly Hit[];
  weight: number;
}

export interface FusedHit {
  row: number;
  score: number;
  parts: (number | undefined)[];
}

export function fuseRankings(lists: readonly RankedList[], k: number): FusedHit[] {
  const fused = new Map<number, FusedHit>();
  lists.forEach((list, at) => {
    list.hits.forEach((hit, rank) => {
      const current = fused.get(hit.row) ?? { row: hit.row, score: 0, parts: lists.map(() => undefined) };
      current.score += list.weight / (k + rank + 1);
      current.parts[at] = hit.score;
      fused.set(hit.row, current);
    });
  });
  return [...fused.values()].sort((a, b) => b.score - a.score);
}
