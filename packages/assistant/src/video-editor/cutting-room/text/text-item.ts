import { FIRST_FONT } from './font-catalogue';
import type { TextMotion } from './motion/text-motion';
import type { TextStyle } from './text-style';

export type TextAlignment = 'left' | 'centre' | 'right';

export const TEXT_ALIGNMENTS: readonly TextAlignment[] = ['left', 'centre', 'right'];

export const DEFAULT_TEXT_COLOUR = '#ffffff';

export const DEFAULT_TEXT_WORDS = 'Your text';

export const BASE_SIZE_FRACTION_OF_FRAME_HEIGHT = 0.08;

export const LINE_HEIGHT_PER_BASE_SIZE = 1.25;

export const INK_MARGIN_PER_BASE_SIZE = 0.3;

export interface CaptionFields {
  readonly styleId: string;
  readonly highlight: string;
}

export interface TextItem {
  readonly words: string;
  readonly fontId: string;
  readonly colour: string;
  readonly align: TextAlignment;
  readonly caption?: CaptionFields;
  readonly motion?: TextMotion;
  readonly style?: TextStyle;
}

export const DEFAULT_TEXT_ITEM: TextItem = {
  words: DEFAULT_TEXT_WORDS,
  fontId: FIRST_FONT.id,
  colour: DEFAULT_TEXT_COLOUR,
  align: 'centre',
};

export function baseSizePx(frameHeightPx: number): number {
  return frameHeightPx * BASE_SIZE_FRACTION_OF_FRAME_HEIGHT;
}
