import { UNITS, quantiseMm, type UnitId } from './units';

export function sameAsShown(
  next: number,
  current: number,
  spec: { mmPer: number },
  decimals: number
): boolean {
  const shown = (mm: number) => (mm / spec.mmPer).toFixed(decimals);
  return shown(next) === shown(current);
}

export function settledCommitMm(
  mm: number,
  current: number,
  min: number,
  max: number,
  unit: UnitId,
  decimals: number = UNITS[unit].decimals
): number | null {
  const spec = UNITS[unit];
  const settled = Math.min(max, Math.max(min, quantiseMm(mm)));
  if (sameAsShown(settled, current, spec, decimals)) return null;
  return settled;
}
