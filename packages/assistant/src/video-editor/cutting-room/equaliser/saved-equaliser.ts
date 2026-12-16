import { HIGHEST_HZ, LOWEST_HZ, MOST_DB, MOST_POINTS, sortedPoints, type EqPoint, type Equaliser } from './equaliser';
import { isFxType, normaliseFxParams, type FxNode } from './hyperframes/fx-registry';

export const MOST_EFFECTS = 16;

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPoint(saved: unknown): EqPoint | null {
  if (!isRecord(saved)) return null;
  const { hz, db } = saved;
  if (!finite(hz) || !finite(db) || hz < LOWEST_HZ || hz > HIGHEST_HZ || Math.abs(db) > MOST_DB) return null;
  return { hz, db };
}

function readEffect(saved: unknown): FxNode | null {
  if (!isRecord(saved) || !isFxType(saved.type) || !isRecord(saved.params)) return null;
  return { type: saved.type, params: normaliseFxParams(saved.type, saved.params) };
}

function readEffects(saved: unknown): readonly FxNode[] | null | undefined {
  if (saved === undefined) return undefined;
  if (!Array.isArray(saved) || saved.length > MOST_EFFECTS) return null;
  const read = saved.map(readEffect);
  return read.some((effect) => effect === null) ? null : (read as FxNode[]);
}

export function readEqualiser(saved: unknown): Equaliser | undefined {
  if (!isRecord(saved)) return undefined;
  const { points, sound, effects } = saved;
  if (!Array.isArray(points) || points.length > MOST_POINTS) return undefined;
  const read = points.map(readPoint);
  if (read.some((point) => point === null)) return undefined;
  if (sound !== undefined && typeof sound !== 'string') return undefined;
  const chain = readEffects(effects);
  if (chain === null) return undefined;
  return { points: sortedPoints(read as EqPoint[]), ...(sound === undefined ? {} : { sound }), ...(chain && chain.length > 0 ? { effects: chain } : {}) };
}

export function withSavedEqualiser<T extends object>(piece: T): T {
  if (!('equaliser' in piece)) return piece;
  const { equaliser: saved, ...rest } = piece as T & { readonly equaliser: unknown };
  const equaliser = readEqualiser(saved);
  return (equaliser ? { ...rest, equaliser } : rest) as T;
}
