import type { ColorMatrix } from '../look/color-matrix';
import { BLACK_AND_WHITE_FULL_MATRIX, SEPIA_FULL_MATRIX } from './colour-effect-matrices';

export type EffectKind = 'colour' | 'vignette' | 'fade-in' | 'fade-out';

type RowBase = { readonly id: string; readonly name: string };
export type ColourEffectRow = RowBase & { readonly kind: 'colour'; readonly fullMatrix: ColorMatrix };
export type PlainEffectRow = RowBase & { readonly kind: Exclude<EffectKind, 'colour'> };
export type EffectRow = ColourEffectRow | PlainEffectRow;

export const EFFECT_ROWS: readonly EffectRow[] = Object.freeze([
  { id: 'black-and-white', name: 'Black and white', kind: 'colour', fullMatrix: BLACK_AND_WHITE_FULL_MATRIX },
  { id: 'sepia', name: 'Sepia', kind: 'colour', fullMatrix: SEPIA_FULL_MATRIX },
  { id: 'vignette', name: 'Vignette', kind: 'vignette' },
  { id: 'fade-in', name: 'Fade in from black', kind: 'fade-in' },
  { id: 'fade-out', name: 'Fade out to black', kind: 'fade-out' },
]);

const ROWS_BY_ID: ReadonlyMap<string, EffectRow> = new Map(EFFECT_ROWS.map((row) => [row.id, row]));

export function effectRow(id: string): EffectRow | undefined {
  return ROWS_BY_ID.get(id);
}

export function isColourRow(row: EffectRow): row is ColourEffectRow {
  return row.kind === 'colour';
}
