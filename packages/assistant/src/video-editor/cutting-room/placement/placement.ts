export interface Placement {
  readonly scalePercent: number;
  readonly x: number;
  readonly y: number;
  readonly rotationDegrees: number;
}

export const FITTED_SCALE_PERCENT = 100;
export const MIN_SCALE_PERCENT = 1;
export const MAX_SCALE_PERCENT = 1000;
export const MAX_OFFSET_SHORT_SIDES = 10;
export const HALF_TURN_DEGREES = 180;
export const FULL_TURN_DEGREES = 360;

export const NEUTRAL_PLACEMENT: Placement = { scalePercent: FITTED_SCALE_PERCENT, x: 0, y: 0, rotationDegrees: 0 };

function within(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function normalisedDegrees(degrees: number): number {
  const turned = degrees % FULL_TURN_DEGREES;
  if (turned > HALF_TURN_DEGREES) return turned - FULL_TURN_DEGREES;
  if (turned <= -HALF_TURN_DEGREES) return turned + FULL_TURN_DEGREES;
  return turned;
}

export function clampPlacement(placement: Placement): Placement {
  return {
    scalePercent: within(placement.scalePercent, MIN_SCALE_PERCENT, MAX_SCALE_PERCENT),
    x: within(placement.x, -MAX_OFFSET_SHORT_SIDES, MAX_OFFSET_SHORT_SIDES),
    y: within(placement.y, -MAX_OFFSET_SHORT_SIDES, MAX_OFFSET_SHORT_SIDES),
    rotationDegrees: normalisedDegrees(placement.rotationDegrees),
  };
}

export function isNeutral(placement: Placement): boolean {
  return (
    placement.scalePercent === NEUTRAL_PLACEMENT.scalePercent &&
    placement.x === NEUTRAL_PLACEMENT.x &&
    placement.y === NEUTRAL_PLACEMENT.y &&
    placement.rotationDegrees === NEUTRAL_PLACEMENT.rotationDegrees
  );
}
