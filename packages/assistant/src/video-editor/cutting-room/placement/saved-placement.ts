import { clampPlacement, isNeutral, NEUTRAL_PLACEMENT, type Placement } from './placement';

export interface SavedPlacement {
  readonly scalePercent: number;
  readonly x: number;
  readonly y: number;
  readonly rotationDegrees: number;
}

export function savedPlacement(placement: Placement): SavedPlacement | undefined {
  const clamped = clampPlacement(placement);
  if (isNeutral(clamped)) return undefined;
  return { scalePercent: clamped.scalePercent, x: clamped.x, y: clamped.y, rotationDegrees: clamped.rotationDegrees };
}

function finiteField(record: Record<string, unknown>, name: keyof SavedPlacement): number | undefined {
  const value = record[name];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function readPlacement(saved: unknown): Placement {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return NEUTRAL_PLACEMENT;
  const record = saved as Record<string, unknown>;
  const scalePercent = finiteField(record, 'scalePercent');
  const x = finiteField(record, 'x');
  const y = finiteField(record, 'y');
  const rotationDegrees = finiteField(record, 'rotationDegrees');
  if (scalePercent === undefined || x === undefined || y === undefined || rotationDegrees === undefined) return NEUTRAL_PLACEMENT;
  return clampPlacement({ scalePercent, x, y, rotationDegrees });
}
