import { NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { DEFAULT_TEXT_ITEM, type TextItem } from '../text/text-item';
import type { OverlayFields } from '../overlays/overlay-fields';

export const TEXT_DEFAULT_MS = 3000;
export const TEXT_MIN_MS = 500;
export const TEXT_START_SCALE_PERCENT = 50;
export const TEXT_START_PLACEMENT: Placement = { ...NEUTRAL_PLACEMENT, scalePercent: TEXT_START_SCALE_PERCENT };

export type TextPiece = {
  readonly id: string;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly content: TextItem;
  readonly placement: Placement;
  readonly overlay?: OverlayFields;
};

export type TextTrack = { readonly id: string; readonly items: readonly TextPiece[] };

export function textPiece(id: string, startMs: number, content: TextItem = DEFAULT_TEXT_ITEM): TextPiece {
  return { id, startMs: Math.max(0, startMs), lengthMs: TEXT_DEFAULT_MS, content, placement: TEXT_START_PLACEMENT };
}

export function textEndMs(piece: TextPiece): number {
  return piece.startMs + piece.lengthMs;
}
