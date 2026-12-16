import { hasLineStyles, type LineStyles } from './line-styles';

export type EffectKind = 'glow' | 'outline' | 'depth' | 'neon';

export const EFFECT_KINDS: readonly EffectKind[] = ['glow', 'outline', 'depth', 'neon'];

export interface TextGradient {
  readonly from: string;
  readonly via: string;
  readonly to: string;
  readonly angleDegrees: number;
  readonly flowing: boolean;
}

export interface TextEffect {
  readonly kind: EffectKind;
  readonly colour: string;
  readonly sizePercent: number;
}

export interface TextStyle {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly spacingPercent: number;
  readonly opacityPercent: number;
  readonly gradient: TextGradient | null;
  readonly effect: TextEffect | null;
  readonly background?: TextBackground | null;
  readonly border?: TextBorder | null;
  readonly outline?: TextLetterOutline | null;
  readonly upperCase?: boolean;
  readonly lines?: LineStyles;
}

export interface TextBackground {
  readonly colour: string;
  readonly opacityPercent: number;
  readonly roundnessPercent: number;
  readonly paddingPercent: number;
}

export interface TextBorder {
  readonly colour: string;
  readonly widthPercent: number;
}

export interface TextLetterOutline {
  readonly colour: string;
  readonly sizePercent: number;
}

export const FULL_OPACITY_PERCENT = 100;
export const SPACING_MIN_PERCENT = -10;
export const SPACING_MAX_PERCENT = 60;
export const EFFECT_SIZE_MIN_PERCENT = 1;
export const EFFECT_SIZE_MAX_PERCENT = 110;
export const DEFAULT_EFFECT_SIZE_PERCENT = 28;
export const DEFAULT_GRADIENT_ANGLE_DEGREES = 90;
export const FULL_CIRCLE_DEGREES = 360;

export const ROUNDNESS_MAX_PERCENT = 100;
export const DEFAULT_ROUNDNESS_PERCENT = 30;
export const PADDING_MAX_PERCENT = 100;
export const DEFAULT_PADDING_PERCENT = 25;
export const BORDER_WIDTH_MIN_PERCENT = 1;
export const BORDER_WIDTH_MAX_PERCENT = 30;
export const DEFAULT_BORDER_WIDTH_PERCENT = 4;
export const LETTER_OUTLINE_MIN_PERCENT = 1;
export const LETTER_OUTLINE_MAX_PERCENT = 30;
export const DEFAULT_LETTER_OUTLINE_PERCENT = 10;

export const PLAIN_STYLE: TextStyle = {
  bold: false,
  italic: false,
  spacingPercent: 0,
  opacityPercent: FULL_OPACITY_PERCENT,
  gradient: null,
  effect: null,
};

export function isPlainStyle(style: TextStyle | undefined): boolean {
  return (
    !style ||
    (!style.bold &&
      !style.italic &&
      style.spacingPercent === 0 &&
      style.opacityPercent === FULL_OPACITY_PERCENT &&
      style.gradient === null &&
      style.effect === null &&
      !style.background &&
      !style.border &&
      !style.outline &&
      style.upperCase !== true &&
      !hasLineStyles(style.lines))
  );
}
