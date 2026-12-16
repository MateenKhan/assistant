import type { IconProps } from '../host/icons';
import { CAPTION_YELLOW } from '../text/caption-styles';
import { FONT_CATALOGUE, type FontRow } from '../text/font-catalogue';
import { DEFAULT_TEXT_COLOUR, type TextAlignment } from '../text/text-item';
import { IconAlignCentre, IconAlignLeft, IconAlignRight } from './SheetIcons';
import { layerTarget } from '../../mount/editor-root';

export const BLACK_COLOUR = '#000000';

export interface Swatch {
  readonly id: string;
  readonly name: string;
  readonly token: string | null;
  readonly fixed: string;
}

export const SWATCHES: readonly Swatch[] = [
  { id: 'white', name: 'White', token: null, fixed: DEFAULT_TEXT_COLOUR },
  { id: 'black', name: 'Black', token: null, fixed: BLACK_COLOUR },
  { id: 'mint', name: 'Mint', token: '--accent', fixed: '' },
  { id: 'coral', name: 'Coral', token: '--danger', fixed: '' },
  { id: 'sky', name: 'Sky', token: '--focus', fixed: '' },
  { id: 'grey', name: 'Grey', token: '--text-dim', fixed: '' },
  { id: 'yellow', name: 'Yellow', token: null, fixed: CAPTION_YELLOW },
];

export function swatchColour(swatch: Swatch): string {
  if (!swatch.token) return swatch.fixed;
  if (typeof document === 'undefined') return '';
  return getComputedStyle(layerTarget()).getPropertyValue(swatch.token).trim();
}

export function swatchPaint(swatch: Swatch): string {
  return swatch.token ? `var(${swatch.token})` : swatch.fixed;
}

const CURSIVE_FIRST = (a: FontRow, b: FontRow): number => Number(b.kind === 'cursive') - Number(a.kind === 'cursive');

export const FONT_ROWS: readonly FontRow[] = [...FONT_CATALOGUE].sort(CURSIVE_FIRST);

export interface AlignOption {
  readonly align: TextAlignment;
  readonly label: string;
  readonly icon: (props: IconProps) => JSX.Element;
}

export const ALIGN_OPTIONS: readonly AlignOption[] = [
  { align: 'left', label: 'Align left', icon: IconAlignLeft },
  { align: 'centre', label: 'Align centre', icon: IconAlignCentre },
  { align: 'right', label: 'Align right', icon: IconAlignRight },
];
