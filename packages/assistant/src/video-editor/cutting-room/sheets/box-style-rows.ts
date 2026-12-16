import type { TextItem } from '../text/text-item';
import {
  BORDER_WIDTH_MAX_PERCENT,
  BORDER_WIDTH_MIN_PERCENT,
  DEFAULT_BORDER_WIDTH_PERCENT,
  DEFAULT_LETTER_OUTLINE_PERCENT,
  DEFAULT_PADDING_PERCENT,
  DEFAULT_ROUNDNESS_PERCENT,
  FULL_OPACITY_PERCENT,
  LETTER_OUTLINE_MAX_PERCENT,
  LETTER_OUTLINE_MIN_PERCENT,
  PADDING_MAX_PERCENT,
  PLAIN_STYLE,
  ROUNDNESS_MAX_PERCENT,
  type TextBackground,
  type TextBorder,
  type TextLetterOutline,
} from '../text/text-style';
import { withStyle } from './text-number-rows';
import { BLACK_COLOUR } from './text-options';
import type { ValueRow } from './value-rows';

export type BoxNumbers = {
  readonly backgroundOpacityPercent: number;
  readonly roundnessPercent: number;
  readonly paddingPercent: number;
  readonly borderWidthPercent: number;
  readonly outlineSizePercent: number;
};

const PERCENT_SUFFIX = '%';
const ONE_STEP = 1;
const ONE_PER_SHOWN = 1;

const row = (key: keyof BoxNumbers, caption: string, testId: string, min: number, max: number, neutral: number): ValueRow<BoxNumbers> => ({
  key,
  caption,
  testId,
  min,
  max,
  step: ONE_STEP,
  neutral,
  suffix: PERCENT_SUFFIX,
  storedPerShown: ONE_PER_SHOWN,
});

export const BACKGROUND_ROWS: readonly ValueRow<BoxNumbers>[] = [
  row('backgroundOpacityPercent', 'Background opacity', 'cutting-text-background-opacity', 0, FULL_OPACITY_PERCENT, FULL_OPACITY_PERCENT),
  row('roundnessPercent', 'Roundness', 'cutting-text-background-roundness', 0, ROUNDNESS_MAX_PERCENT, DEFAULT_ROUNDNESS_PERCENT),
  row('paddingPercent', 'Padding', 'cutting-text-background-padding', 0, PADDING_MAX_PERCENT, DEFAULT_PADDING_PERCENT),
];
export const BORDER_ROW = row(
  'borderWidthPercent',
  'Border width',
  'cutting-text-border-width',
  BORDER_WIDTH_MIN_PERCENT,
  BORDER_WIDTH_MAX_PERCENT,
  DEFAULT_BORDER_WIDTH_PERCENT,
);
export const OUTLINE_ROW = row(
  'outlineSizePercent',
  'Outline width',
  'cutting-text-outline-width',
  LETTER_OUTLINE_MIN_PERCENT,
  LETTER_OUTLINE_MAX_PERCENT,
  DEFAULT_LETTER_OUTLINE_PERCENT,
);

export function boxNumbersOf(item: TextItem): BoxNumbers {
  const style = item.style ?? PLAIN_STYLE;
  return {
    backgroundOpacityPercent: style.background?.opacityPercent ?? FULL_OPACITY_PERCENT,
    roundnessPercent: style.background?.roundnessPercent ?? DEFAULT_ROUNDNESS_PERCENT,
    paddingPercent: style.background?.paddingPercent ?? DEFAULT_PADDING_PERCENT,
    borderWidthPercent: style.border?.widthPercent ?? DEFAULT_BORDER_WIDTH_PERCENT,
    outlineSizePercent: style.outline?.sizePercent ?? DEFAULT_LETTER_OUTLINE_PERCENT,
  };
}

export function withBoxNumbers(item: TextItem, numbers: BoxNumbers): TextItem {
  const style = item.style ?? PLAIN_STYLE;
  return withStyle(item, {
    background: style.background
      ? {
          ...style.background,
          opacityPercent: numbers.backgroundOpacityPercent,
          roundnessPercent: numbers.roundnessPercent,
          paddingPercent: numbers.paddingPercent,
        }
      : null,
    border: style.border ? { ...style.border, widthPercent: numbers.borderWidthPercent } : null,
    outline: style.outline ? { ...style.outline, sizePercent: numbers.outlineSizePercent } : null,
  });
}

export function newBackground(): TextBackground {
  return {
    colour: BLACK_COLOUR,
    opacityPercent: FULL_OPACITY_PERCENT,
    roundnessPercent: DEFAULT_ROUNDNESS_PERCENT,
    paddingPercent: DEFAULT_PADDING_PERCENT,
  };
}

export function newBorder(colour: string): TextBorder {
  return { colour, widthPercent: DEFAULT_BORDER_WIDTH_PERCENT };
}

export function newLetterOutline(): TextLetterOutline {
  return { colour: BLACK_COLOUR, sizePercent: DEFAULT_LETTER_OUTLINE_PERCENT };
}
