import { DEFAULT_MOTION, INTENSITY_MAX_PERCENT, MOTION_DELAY_MAX_MS, MOTION_DURATION_MAX_MS, MOTION_DURATION_MIN_MS, type TextMotion } from '../text/motion/text-motion';
import type { TextItem } from '../text/text-item';
import { DEFAULT_EFFECT_SIZE_PERCENT, DEFAULT_GRADIENT_ANGLE_DEGREES, EFFECT_SIZE_MAX_PERCENT, EFFECT_SIZE_MIN_PERCENT, FULL_CIRCLE_DEGREES, FULL_OPACITY_PERCENT, PLAIN_STYLE, SPACING_MAX_PERCENT, SPACING_MIN_PERCENT, type TextStyle } from '../text/text-style';
import type { ValueRow } from './value-rows';

export type TextNumbers = {
  readonly durationMs: number;
  readonly delayMs: number;
  readonly intensityPercent: number;
  readonly spacingPercent: number;
  readonly opacityPercent: number;
  readonly angleDegrees: number;
  readonly effectSizePercent: number;
};

const MS_SUFFIX = ' ms';
const PERCENT_SUFFIX = '%';
const DEGREE_SUFFIX = '°';
const MS_STEP = 50;
const ONE_STEP = 1;
const ONE_PER_SHOWN = 1;

const row = (key: keyof TextNumbers, caption: string, testId: string, min: number, max: number, neutral: number, suffix: string, step = ONE_STEP): ValueRow<TextNumbers> => ({ key, caption, testId, min, max, step, neutral, suffix, storedPerShown: ONE_PER_SHOWN });

export const MOTION_ROWS = (prefix: string): readonly ValueRow<TextNumbers>[] => [
  row('durationMs', 'Length', `${prefix}-motion-length`, MOTION_DURATION_MIN_MS, MOTION_DURATION_MAX_MS, DEFAULT_MOTION.durationMs, MS_SUFFIX, MS_STEP),
  row('delayMs', 'Delay', `${prefix}-motion-delay`, 0, MOTION_DELAY_MAX_MS, DEFAULT_MOTION.delayMs, MS_SUFFIX, MS_STEP),
  row('intensityPercent', 'Strength', `${prefix}-motion-strength`, 0, INTENSITY_MAX_PERCENT, DEFAULT_MOTION.intensityPercent, PERCENT_SUFFIX),
];

export const SPACING_ROW = row('spacingPercent', 'Spacing', 'cutting-text-spacing', SPACING_MIN_PERCENT, SPACING_MAX_PERCENT, PLAIN_STYLE.spacingPercent, PERCENT_SUFFIX);
export const OPACITY_ROW = row('opacityPercent', 'Opacity', 'cutting-text-opacity', 0, FULL_OPACITY_PERCENT, FULL_OPACITY_PERCENT, PERCENT_SUFFIX);
export const ANGLE_ROW = row('angleDegrees', 'Angle', 'cutting-text-gradient-angle', 0, FULL_CIRCLE_DEGREES, DEFAULT_GRADIENT_ANGLE_DEGREES, DEGREE_SUFFIX);
export const EFFECT_SIZE_ROW = row('effectSizePercent', 'Effect size', 'cutting-text-effect-size', EFFECT_SIZE_MIN_PERCENT, EFFECT_SIZE_MAX_PERCENT, DEFAULT_EFFECT_SIZE_PERCENT, PERCENT_SUFFIX);

export function numbersOf(item: TextItem): TextNumbers {
  const motion = item.motion ?? DEFAULT_MOTION;
  const style = item.style ?? PLAIN_STYLE;
  return {
    durationMs: motion.durationMs,
    delayMs: motion.delayMs,
    intensityPercent: motion.intensityPercent,
    spacingPercent: style.spacingPercent,
    opacityPercent: style.opacityPercent,
    angleDegrees: style.gradient?.angleDegrees ?? DEFAULT_GRADIENT_ANGLE_DEGREES,
    effectSizePercent: style.effect?.sizePercent ?? DEFAULT_EFFECT_SIZE_PERCENT,
  };
}

export function withMotion(item: TextItem, patch: Partial<TextMotion>): TextItem {
  return { ...item, motion: { ...(item.motion ?? DEFAULT_MOTION), ...patch } };
}

export function withStyle(item: TextItem, patch: Partial<TextStyle>): TextItem {
  return { ...item, style: { ...(item.style ?? PLAIN_STYLE), ...patch } };
}

export function withNumbers(item: TextItem, numbers: TextNumbers): TextItem {
  const style = item.style ?? PLAIN_STYLE;
  const motion = withMotion(item, { durationMs: numbers.durationMs, delayMs: numbers.delayMs, intensityPercent: numbers.intensityPercent });
  const changedStyle = numbers.spacingPercent !== style.spacingPercent || numbers.opacityPercent !== style.opacityPercent || (style.gradient && numbers.angleDegrees !== style.gradient.angleDegrees) || (style.effect && numbers.effectSizePercent !== style.effect.sizePercent);
  if (!changedStyle) return motion;
  return withStyle(motion, {
    spacingPercent: numbers.spacingPercent,
    opacityPercent: numbers.opacityPercent,
    gradient: style.gradient ? { ...style.gradient, angleDegrees: numbers.angleDegrees } : null,
    effect: style.effect ? { ...style.effect, sizePercent: numbers.effectSizePercent } : null,
  });
}
