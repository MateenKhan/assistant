import { firstAtOrAfter } from '../beats/beat-marks';

export type HitSpan = { readonly inMs: number; readonly rate: number; readonly lengthMs: number };

export function forEachHitBetween(hitsMs: readonly number[], span: HitSpan, fromLocalMs: number, toLocalMs: number, visit: (localMs: number) => void): void {
  const endLocalMs = Math.min(toLocalMs, span.lengthMs);
  for (let index = firstAtOrAfter(hitsMs, span.inMs + Math.max(0, fromLocalMs) * span.rate); index < hitsMs.length; index += 1) {
    const localMs = (hitsMs[index] - span.inMs) / span.rate;
    if (localMs >= endLocalMs) return;
    if (localMs >= fromLocalMs) visit(localMs);
  }
}
