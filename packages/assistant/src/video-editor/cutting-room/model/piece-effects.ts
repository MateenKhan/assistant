import type { PieceEffect } from '../effects/piece-effects';

export type { PieceEffect };

export type PieceEffects = readonly PieceEffect[];

export const NO_EFFECTS: PieceEffects = Object.freeze([]);

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function savedLength(record: Record<string, unknown>): number | undefined {
  if (finite(record.lengthSeconds)) return record.lengthSeconds;
  return finite(record.seconds) ? record.seconds : undefined;
}

function readEffect(saved: unknown): PieceEffect[] {
  if (typeof saved !== 'object' || saved === null) return [];
  const record = saved as Record<string, unknown>;
  const { id, strength } = record;
  if (typeof id !== 'string' || id.length === 0) return [];
  const lengthSeconds = savedLength(record);
  return [{ id, ...(finite(strength) ? { strength } : {}), ...(lengthSeconds === undefined ? {} : { lengthSeconds }) }];
}

export function readPieceEffects(saved: unknown): PieceEffects {
  return Array.isArray(saved) ? saved.flatMap(readEffect) : NO_EFFECTS;
}
