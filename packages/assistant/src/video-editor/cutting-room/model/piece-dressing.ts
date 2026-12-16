import { clampLook, isNeutralLook, LOOK_KEYS, NEUTRAL_LOOK, type Look } from '../look/look';
import { readSavedLook } from '../look/saved-look';
import { clampPlacement, isNeutral, NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { readPlacement } from '../placement/saved-placement';
import { NO_EFFECTS, readPieceEffects, type PieceEffects } from './piece-effects';
import type { PieceMotion } from './piece-keyframes';

export type PieceDressing = { readonly look?: Look; readonly placement?: Placement; readonly effects?: PieceEffects } & PieceMotion;

export function lookOf(piece: PieceDressing): Look {
  return piece.look ?? NEUTRAL_LOOK;
}

export function placementOf(piece: PieceDressing): Placement {
  return piece.placement ?? NEUTRAL_PLACEMENT;
}

export function effectsOf(piece: PieceDressing): PieceEffects {
  return piece.effects ?? NO_EFFECTS;
}

function isUndressed(piece: PieceDressing): boolean {
  return !('look' in piece) && !('placement' in piece) && !('effects' in piece);
}

function keptPlacement(placement: Placement | undefined): Placement | undefined {
  if (!placement) return undefined;
  const clamped = clampPlacement(placement);
  return isNeutral(clamped) ? undefined : clamped;
}

export function withDressing<T extends PieceDressing>(piece: T, dressing: PieceDressing): T {
  const { look: _look, placement: _placement, effects: _effects, ...rest } = piece;
  const look = dressing.look && !isNeutralLook(dressing.look) ? clampLook(dressing.look) : undefined;
  const placement = keptPlacement(dressing.placement);
  const effects = dressing.effects && dressing.effects.length > 0 ? dressing.effects : undefined;
  return { ...rest, ...(look ? { look } : {}), ...(placement ? { placement } : {}), ...(effects ? { effects } : {}) } as T;
}

function readLook(saved: unknown): Look {
  if (Array.isArray(saved)) return readSavedLook(saved);
  if (typeof saved !== 'object' || saved === null) return NEUTRAL_LOOK;
  const record = saved as Record<string, unknown>;
  return readSavedLook(LOOK_KEYS.map((key) => record[key]));
}

export function restoredDressing<T extends PieceDressing>(piece: T): T {
  if (isUndressed(piece)) return piece;
  const saved = piece as Record<string, unknown>;
  return withDressing(piece, { look: readLook(saved.look), placement: readPlacement(saved.placement), effects: readPieceEffects(saved.effects) });
}
