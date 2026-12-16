import type { MatchRange } from './rank';

export type Segment = { text: string; hit: boolean };

export function segmentsOf(text: string, ranges: readonly MatchRange[], field: number): Segment[] {
  const spans = ranges
    .filter((r) => r.field === field && r.end > r.start)
    .map((r) => [Math.max(0, r.start), Math.min(text.length, r.end)] as const)
    .sort((a, b) => a[0] - b[0]);
  const out: Segment[] = [];
  let at = 0;
  for (const [start, end] of spans) {
    if (end <= at) continue;
    const from = Math.max(start, at);
    if (from > at) out.push({ text: text.slice(at, from), hit: false });
    out.push({ text: text.slice(from, end), hit: true });
    at = end;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}
