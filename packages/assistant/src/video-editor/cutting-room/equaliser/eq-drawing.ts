import { CLOSEST_POINT_SHARE, MOST_DB, MOST_POINTS, type Equaliser } from './equaliser';
import { dbShare, pitchesAcross, pitchShare, responseDb, sharePitch } from './eq-response';

export type Size = { readonly width: number; readonly height: number };

export type EqLineControl = { readonly kind: 'add'; readonly label: string } | { readonly kind: 'remove'; readonly index: number; readonly label: string } | { readonly kind: 'none'; readonly label: string };

export const CURVE_SAMPLES = 120;
export const TILE_SAMPLES = 40;
export const LEVEL_PITCH_COUNT = 40;
export const LEVEL_FLOOR_DB = -100;
export const LEVEL_TOP_DB = -10;
export const LEVEL_PITCHES: readonly number[] = pitchesAcross(LEVEL_PITCH_COUNT);

const ADD_LABEL = 'Add a point where the line crosses the curve';
const REMOVE_LABEL = 'Remove the point the line stands on';
const FULL_LABEL = `No more points: a sound holds at most ${MOST_POINTS}`;
const CLOSE_LABEL = 'Too close to a point to add one here';

export function pitchX(size: Size, hz: number): number {
  return pitchShare(hz) * size.width;
}

export function dbY(size: Size, db: number): number {
  return size.height * (1 - dbShare(db));
}

export function responseLine(equaliser: Equaliser, size: Size, samples: number): { x: number; y: number }[] {
  return Array.from({ length: samples + 1 }, (_, step) => {
    const share = step / samples;
    const db = Math.min(MOST_DB, Math.max(-MOST_DB, responseDb(equaliser, sharePitch(share))));
    return { x: share * size.width, y: dbY(size, db) };
  });
}

export function responsePath(equaliser: Equaliser, size: Size): string {
  return responseLine(equaliser, size, CURVE_SAMPLES)
    .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
}

export function tileDrawing(equaliser: Equaliser, size: Size): string {
  return responseLine(equaliser, size, TILE_SAMPLES)
    .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
}

export function responseAt(equaliser: Equaliser, pitches: readonly number[]): string {
  return pitches.map((hz) => responseDb(equaliser, hz).toFixed(2)).join(',');
}

export function eqLineControl(equaliser: Equaliser, lineShare: number, onPoint: number | null): EqLineControl {
  if (onPoint !== null) return { kind: 'remove', index: onPoint, label: REMOVE_LABEL };
  if (equaliser.points.length >= MOST_POINTS) return { kind: 'none', label: FULL_LABEL };
  const near = equaliser.points.some((point) => Math.abs(pitchShare(point.hz) - lineShare) < CLOSEST_POINT_SHARE);
  return near ? { kind: 'none', label: CLOSE_LABEL } : { kind: 'add', label: ADD_LABEL };
}

export type LevelBins = readonly (readonly [number, number])[];

export function levelBins(sampleRate: number, fftSize: number, pitches: readonly number[]): LevelBins {
  const binHz = sampleRate / fftSize;
  const lastBin = fftSize / 2 - 1;
  return pitches.map((hz, index) => {
    const below = index > 0 ? Math.sqrt(hz * pitches[index - 1]) : hz;
    const above = index < pitches.length - 1 ? Math.sqrt(hz * pitches[index + 1]) : hz;
    const lo = Math.min(lastBin, Math.max(0, Math.round(below / binHz)));
    const hi = Math.min(lastBin, Math.max(lo, Math.round(above / binHz)));
    return [lo, hi] as const;
  });
}

export function readLevels(spectrum: Float32Array, bins: LevelBins, into: Float32Array): void {
  bins.forEach(([lo, hi], index) => {
    let loudest = LEVEL_FLOOR_DB;
    for (let bin = lo; bin <= hi; bin += 1) if (spectrum[bin] > loudest) loudest = spectrum[bin];
    into[index] = loudest;
  });
}

export function levelPath(levels: Float32Array, size: Size): string {
  const parts: string[] = [];
  levels.forEach((db, index) => {
    const share = (Math.min(LEVEL_TOP_DB, Math.max(LEVEL_FLOOR_DB, db)) - LEVEL_FLOOR_DB) / (LEVEL_TOP_DB - LEVEL_FLOOR_DB);
    parts.push(`${index === 0 ? 'M' : 'L'}${pitchX(size, LEVEL_PITCHES[index]).toFixed(1)} ${(size.height * (1 - share)).toFixed(1)}`);
  });
  return parts.join(' ');
}
