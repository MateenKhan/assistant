import { composeAfter, type ColorMatrix } from '../look/color-matrix';
import type { Look } from '../look/look';
import { lookToColorMatrix } from '../look/look-matrix';
import { blendFromIdentity } from './colour-effect-matrices';
import { EFFECT_ROWS, isColourRow } from './effect-catalogue';
import { findEffect, settingValue, STRENGTH_MAX, type PieceEffect } from './piece-effects';

export function pieceColorMatrix(look: Look, effects: readonly PieceEffect[]): ColorMatrix {
  let matrix = lookToColorMatrix(look);
  for (const row of EFFECT_ROWS) {
    if (!isColourRow(row)) continue;
    const effect = findEffect(effects, row.id);
    if (!effect) continue;
    const fraction = settingValue(row, effect) / STRENGTH_MAX;
    if (fraction > 0) matrix = composeAfter(blendFromIdentity(row.fullMatrix, fraction), matrix);
  }
  return matrix;
}
