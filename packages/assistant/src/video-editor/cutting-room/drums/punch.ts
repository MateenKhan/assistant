import { firstAtOrAfter } from '../beats/beat-marks';
import { MS_PER_SECOND } from '../model/frames';

export type Punch = { readonly amount: number; readonly soften: number };

export const PUNCH_ATTACK_MS = 5;
export const PUNCH_HOLD_MS = 45;
export const PUNCH_RELEASE_MS = 30;
export const PUNCH_LENGTH_MS = PUNCH_ATTACK_MS + PUNCH_HOLD_MS + PUNCH_RELEASE_MS;
export const PUNCH_MOST_BOOST = 1;
export const SOFTEN_MOST_CUT = 0.5;
export const NO_PUNCH: Punch = { amount: 0, soften: 0 };
const UNCHANGED = 1;
const SHARE_MOST = 1;
const SHARE_LEAST = 0;

export function punchIsOn(punch: Punch | undefined): punch is Punch {
  return punch !== undefined && (punch.amount > 0 || punch.soften > 0);
}

function shapeAt(sinceBeatMs: number): number {
  if (sinceBeatMs < 0 || sinceBeatMs >= PUNCH_LENGTH_MS) return 0;
  if (sinceBeatMs < PUNCH_ATTACK_MS) return sinceBeatMs / PUNCH_ATTACK_MS;
  if (sinceBeatMs < PUNCH_ATTACK_MS + PUNCH_HOLD_MS) return 1;
  return 1 - (sinceBeatMs - PUNCH_ATTACK_MS - PUNCH_HOLD_MS) / PUNCH_RELEASE_MS;
}

export function punchGainAt(beatsSourceMs: readonly number[], punch: Punch | undefined, sourceMs: number, rate: number): number {
  if (!punchIsOn(punch)) return UNCHANGED;
  const between = UNCHANGED - punch.soften * SOFTEN_MOST_CUT;
  const peak = UNCHANGED + punch.amount * PUNCH_MOST_BOOST;
  const after = firstAtOrAfter(beatsSourceMs, sourceMs);
  const onBeat = after < beatsSourceMs.length && beatsSourceMs[after] === sourceMs ? after : after - 1;
  if (onBeat < 0) return between;
  return between + (peak - between) * shapeAt((sourceMs - beatsSourceMs[onBeat]) / rate);
}

export type CurveSpan = { readonly fromFilmMs: number; readonly playedMs: number; readonly inMs: number; readonly rate: number };

export function punchedCurve(span: CurveSpan, pointsPerSecond: number, baseAt: (filmMs: number) => number, beatsSourceMs: readonly number[], punch: Punch | undefined, endShare: number): Float32Array {
  const points = Math.max(2, Math.ceil((span.playedMs / MS_PER_SECOND) * pointsPerSecond));
  const curve = new Float32Array(points);
  for (let index = 0; index < points; index += 1) {
    const localMs = (index / (points - 1)) * span.playedMs * endShare;
    curve[index] = baseAt(span.fromFilmMs + localMs) * punchGainAt(beatsSourceMs, punch, span.inMs + localMs * span.rate, span.rate);
  }
  return curve;
}

const share = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? Math.min(SHARE_MOST, Math.max(SHARE_LEAST, value)) : null);

export function restoredPunch(saved: unknown): Punch | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const value = saved as { readonly amount?: unknown; readonly soften?: unknown };
  const amount = share(value.amount);
  const soften = share(value.soften);
  return amount === null || soften === null ? undefined : { amount, soften };
}
