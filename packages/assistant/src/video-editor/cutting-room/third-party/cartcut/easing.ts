export type CubicPoints = readonly [number, number, number, number];

const SOLVE_STEPS = 20;
const SOLVE_TOLERANCE = 1e-6;
const FLAT_SLOPE = 1e-9;
const CUBIC_WEIGHT = 3;
const SLOPE_CROSS_WEIGHT = 6;
const HALF = 2;

function unitBezier(a: number, b: number, u: number): number {
  const v = 1 - u;
  return CUBIC_WEIGHT * v * v * u * a + CUBIC_WEIGHT * v * u * u * b + u * u * u;
}

function unitBezierSlope(a: number, b: number, u: number): number {
  const v = 1 - u;
  return CUBIC_WEIGHT * v * v * a + SLOPE_CROSS_WEIGHT * v * u * (b - a) + CUBIC_WEIGHT * u * u * (1 - b);
}

export function easeAt(curve: CubicPoints, x: number): number {
  const t = Math.min(1, Math.max(0, x));
  const [x1, y1, x2, y2] = curve;
  if (x1 === 0 && y1 === 0 && x2 === 1 && y2 === 1) return t;
  let low = 0;
  let high = 1;
  let u = t;
  for (let step = 0; step < SOLVE_STEPS; step += 1) {
    const error = unitBezier(x1, x2, u) - t;
    if (Math.abs(error) < SOLVE_TOLERANCE) break;
    if (error > 0) high = u;
    else low = u;
    const slope = unitBezierSlope(x1, x2, u);
    const next = slope > FLAT_SLOPE ? u - error / slope : Number.NaN;
    u = Number.isFinite(next) && next > low && next < high ? next : (low + high) / HALF;
  }
  return unitBezier(y1, y2, u);
}
