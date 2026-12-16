import type { PieceEffect } from '../effects/piece-effects';
import { clampLook, LOOK_KEYS, type Look } from '../look/look';

/** An adjustment layer as the export sees it: while it lasts, its look adds to every picture's and its effects stack on them. */
export type AdjustmentSpan = {
  readonly startMs: number;
  readonly endMs: number;
  readonly look: Look;
  readonly effects: readonly PieceEffect[];
};

function covering(spans: readonly AdjustmentSpan[], timeMs: number): AdjustmentSpan[] {
  return spans.filter((span) => timeMs >= span.startMs && timeMs < span.endMs);
}

function added(base: Look, more: readonly Look[]): Look {
  return clampLook(Object.fromEntries(LOOK_KEYS.map((name) => [name, more.reduce((sum, look) => sum + look[name], base[name])])) as Look);
}

/** The pictures with every adjustment layer on at this time applied to them. */
export function withAdjustments<T extends { readonly look: Look; readonly effects: readonly PieceEffect[] }>(
  pictures: T[],
  spans: readonly AdjustmentSpan[] | undefined,
  timeMs: number,
): T[] {
  if (!spans || spans.length === 0) return pictures;
  const on = covering(spans, timeMs);
  if (on.length === 0) return pictures;
  const looks = on.map((span) => span.look);
  const effects = on.flatMap((span) => span.effects);
  return pictures.map((picture) => ({ ...picture, look: added(picture.look, looks), effects: [...picture.effects, ...effects] }));
}
