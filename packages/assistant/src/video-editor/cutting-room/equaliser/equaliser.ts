import type { FxNode } from './hyperframes/fx-registry';

export type EqPoint = { readonly hz: number; readonly db: number };

export type Equaliser = { readonly points: readonly EqPoint[]; readonly sound?: string; readonly effects?: readonly FxNode[] };

export type BandType = 'peaking' | 'lowshelf' | 'highshelf';

export type Band = { readonly type: BandType; readonly hz: number; readonly db: number };

export const LOWEST_HZ = 30;
export const HIGHEST_HZ = 16_000;
export const MOST_DB = 12;
export const MOST_POINTS = 8;
export const PEAK_Q = 1;
export const SHELF_SLOPE = 1;
export const CLOSEST_POINT_SHARE = 0.04;

export const FLAT: Equaliser = { points: [] };

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

export function clampPoint(point: EqPoint): EqPoint {
  return { hz: clamp(point.hz, LOWEST_HZ, HIGHEST_HZ), db: clamp(point.db, -MOST_DB, MOST_DB) };
}

export function sortedPoints(points: readonly EqPoint[]): EqPoint[] {
  return [...points].sort((a, b) => a.hz - b.hz);
}

export function bandsOf(equaliser: Equaliser): Band[] {
  const last = equaliser.points.length - 1;
  return sortedPoints(equaliser.points).map((point, index) => {
    const shelved = last > 0;
    const type: BandType = shelved && index === 0 ? 'lowshelf' : shelved && index === last ? 'highshelf' : 'peaking';
    return { type, hz: point.hz, db: point.db };
  });
}

export function isFlat(equaliser: Equaliser | undefined): boolean {
  return !equaliser || (equaliser.points.every((point) => point.db === 0) && (equaliser.effects ?? []).length === 0);
}

export function edited(equaliser: Equaliser, points: readonly EqPoint[]): Equaliser {
  const { sound: _sound, ...rest } = equaliser;
  return { ...rest, points: sortedPoints(points.map(clampPoint)) };
}

export function withPointAdded(equaliser: Equaliser, point: EqPoint): Equaliser {
  if (equaliser.points.length >= MOST_POINTS) return equaliser;
  return edited(equaliser, [...equaliser.points, point]);
}

export function withPointRemoved(equaliser: Equaliser, index: number): Equaliser {
  if (index < 0 || index >= equaliser.points.length) return equaliser;
  return edited(
    equaliser,
    equaliser.points.filter((_, each) => each !== index),
  );
}

export function withPointMoved(equaliser: Equaliser, index: number, point: EqPoint): Equaliser {
  if (index < 0 || index >= equaliser.points.length) return equaliser;
  const lo = index > 0 ? equaliser.points[index - 1].hz : LOWEST_HZ;
  const hi = index < equaliser.points.length - 1 ? equaliser.points[index + 1].hz : HIGHEST_HZ;
  const moved = clampPoint({ hz: clamp(point.hz, lo, hi), db: point.db });
  return edited(
    equaliser,
    equaliser.points.map((each, at) => (at === index ? moved : each)),
  );
}
