export interface Hit {
  row: number;
  score: number;
}

export function pushTopK(best: Hit[], k: number, row: number, score: number): void {
  if (k <= 0) return;
  if (best.length === k && score <= (best[k - 1]?.score ?? -Infinity)) return;
  let at = best.length;
  while (at > 0 && (best[at - 1]?.score ?? -Infinity) < score) at -= 1;
  best.splice(at, 0, { row, score });
  if (best.length > k) best.pop();
}

export function applyFloors(hits: readonly Hit[], minScore: number, relativeFloor: number): Hit[] {
  const top = hits[0]?.score;
  if (top === undefined || top < minScore) return [];
  const floor = Math.max(minScore, top * relativeFloor);
  return hits.filter((hit) => hit.score >= floor);
}
