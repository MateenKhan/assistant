import {
  hasLineStyles,
  isEmptyLineStyle,
  keptLineStyles,
  LINE_SIZE_MAX_PERCENT,
  LINE_SIZE_MIN_PERCENT,
  LINE_SIZE_NEUTRAL_PERCENT,
  type LineStyle,
  type LineStyles,
  STYLED_LINES_MAX,
} from './line-styles';
import { isAddOn } from './motion/add-on-rows';
import { isEntrance } from './motion/entrance-rows';
import {
  DEFAULT_MOTION,
  INTENSITY_MAX_PERCENT,
  MOTION_DELAY_MAX_MS,
  MOTION_DURATION_MAX_MS,
  MOTION_DURATION_MIN_MS,
  MOTION_UNITS,
  MOTION_WHENS,
  type MotionUnit,
  type MotionWhen,
  type TextMotion,
} from './motion/text-motion';
import {
  BORDER_WIDTH_MAX_PERCENT,
  BORDER_WIDTH_MIN_PERCENT,
  DEFAULT_BORDER_WIDTH_PERCENT,
  DEFAULT_LETTER_OUTLINE_PERCENT,
  DEFAULT_PADDING_PERCENT,
  DEFAULT_ROUNDNESS_PERCENT,
  EFFECT_KINDS,
  EFFECT_SIZE_MAX_PERCENT,
  EFFECT_SIZE_MIN_PERCENT,
  type EffectKind,
  FULL_CIRCLE_DEGREES,
  FULL_OPACITY_PERCENT,
  LETTER_OUTLINE_MAX_PERCENT,
  LETTER_OUTLINE_MIN_PERCENT,
  PADDING_MAX_PERCENT,
  PLAIN_STYLE,
  ROUNDNESS_MAX_PERCENT,
  SPACING_MAX_PERCENT,
  SPACING_MIN_PERCENT,
  type TextBackground,
  type TextBorder,
  type TextEffect,
  type TextGradient,
  type TextLetterOutline,
  type TextStyle,
} from './text-style';

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

type Saved = Record<string, unknown>;

function isRecord(value: unknown): value is Saved {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isColour(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOUR.test(value);
}

function numberIn(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function readMotion(saved: unknown): TextMotion | undefined {
  if (!isRecord(saved)) return undefined;
  return {
    entrance: typeof saved.entrance === 'string' && isEntrance(saved.entrance) ? saved.entrance : DEFAULT_MOTION.entrance,
    addOn: typeof saved.addOn === 'string' && isAddOn(saved.addOn) ? saved.addOn : DEFAULT_MOTION.addOn,
    unit: oneOf<MotionUnit>(saved.unit, MOTION_UNITS, DEFAULT_MOTION.unit),
    when: oneOf<MotionWhen>(saved.when, MOTION_WHENS, DEFAULT_MOTION.when),
    durationMs: numberIn(saved.durationMs, MOTION_DURATION_MIN_MS, MOTION_DURATION_MAX_MS, DEFAULT_MOTION.durationMs),
    delayMs: numberIn(saved.delayMs, 0, MOTION_DELAY_MAX_MS, DEFAULT_MOTION.delayMs),
    intensityPercent: numberIn(saved.intensityPercent, 0, INTENSITY_MAX_PERCENT, DEFAULT_MOTION.intensityPercent),
    repeat: saved.repeat === true,
  };
}

function readGradient(saved: unknown): TextGradient | null {
  if (!isRecord(saved) || !isColour(saved.from) || !isColour(saved.via) || !isColour(saved.to)) return null;
  return {
    from: saved.from,
    via: saved.via,
    to: saved.to,
    angleDegrees: numberIn(saved.angleDegrees, 0, FULL_CIRCLE_DEGREES, 0),
    flowing: saved.flowing === true,
  };
}

function readEffect(saved: unknown): TextEffect | null {
  if (!isRecord(saved) || !isColour(saved.colour)) return null;
  const kind = oneOf<EffectKind | ''>(saved.kind, EFFECT_KINDS, '');
  if (kind === '') return null;
  return {
    kind,
    colour: saved.colour,
    sizePercent: numberIn(saved.sizePercent, EFFECT_SIZE_MIN_PERCENT, EFFECT_SIZE_MAX_PERCENT, EFFECT_SIZE_MIN_PERCENT),
  };
}

function readBackground(saved: unknown): TextBackground | null {
  if (!isRecord(saved) || !isColour(saved.colour)) return null;
  return {
    colour: saved.colour,
    opacityPercent: numberIn(saved.opacityPercent, 0, FULL_OPACITY_PERCENT, FULL_OPACITY_PERCENT),
    roundnessPercent: numberIn(saved.roundnessPercent, 0, ROUNDNESS_MAX_PERCENT, DEFAULT_ROUNDNESS_PERCENT),
    paddingPercent: numberIn(saved.paddingPercent, 0, PADDING_MAX_PERCENT, DEFAULT_PADDING_PERCENT),
  };
}

function readBorder(saved: unknown): TextBorder | null {
  if (!isRecord(saved) || !isColour(saved.colour)) return null;
  return {
    colour: saved.colour,
    widthPercent: numberIn(saved.widthPercent, BORDER_WIDTH_MIN_PERCENT, BORDER_WIDTH_MAX_PERCENT, DEFAULT_BORDER_WIDTH_PERCENT),
  };
}

function readLetterOutline(saved: unknown): TextLetterOutline | null {
  if (!isRecord(saved) || !isColour(saved.colour)) return null;
  return {
    colour: saved.colour,
    sizePercent: numberIn(saved.sizePercent, LETTER_OUTLINE_MIN_PERCENT, LETTER_OUTLINE_MAX_PERCENT, DEFAULT_LETTER_OUTLINE_PERCENT),
  };
}

function readLineStyle(saved: unknown): LineStyle | null {
  if (!isRecord(saved)) return null;
  const line: LineStyle = {
    ...(saved.sizePercent === undefined
      ? {}
      : { sizePercent: numberIn(saved.sizePercent, LINE_SIZE_MIN_PERCENT, LINE_SIZE_MAX_PERCENT, LINE_SIZE_NEUTRAL_PERCENT) }),
    ...(isColour(saved.colour) ? { colour: saved.colour } : {}),
    ...(typeof saved.bold === 'boolean' ? { bold: saved.bold } : {}),
    ...(saved.spacingPercent === undefined
      ? {}
      : { spacingPercent: numberIn(saved.spacingPercent, SPACING_MIN_PERCENT, SPACING_MAX_PERCENT, PLAIN_STYLE.spacingPercent) }),
    ...(typeof saved.upperCase === 'boolean' ? { upperCase: saved.upperCase } : {}),
  };
  return isEmptyLineStyle(line) ? null : line;
}

function readLineStyles(saved: unknown): LineStyles | undefined {
  if (!Array.isArray(saved)) return undefined;
  return keptLineStyles(saved.map(readLineStyle), STYLED_LINES_MAX);
}

export function readStyle(saved: unknown): TextStyle | undefined {
  if (!isRecord(saved)) return undefined;
  const background = readBackground(saved.background);
  const border = readBorder(saved.border);
  const outline = readLetterOutline(saved.outline);
  const lines = readLineStyles(saved.lines);
  return {
    bold: saved.bold === true,
    italic: saved.italic === true,
    spacingPercent: numberIn(saved.spacingPercent, SPACING_MIN_PERCENT, SPACING_MAX_PERCENT, PLAIN_STYLE.spacingPercent),
    opacityPercent: numberIn(saved.opacityPercent, 0, FULL_OPACITY_PERCENT, FULL_OPACITY_PERCENT),
    gradient: readGradient(saved.gradient),
    effect: readEffect(saved.effect),
    ...(background ? { background } : {}),
    ...(border ? { border } : {}),
    ...(outline ? { outline } : {}),
    ...(saved.upperCase === true ? { upperCase: true } : {}),
    ...(lines ? { lines } : {}),
  };
}

export function writeMotion(motion: TextMotion): TextMotion {
  return {
    entrance: motion.entrance,
    addOn: motion.addOn,
    unit: motion.unit,
    when: motion.when,
    durationMs: motion.durationMs,
    delayMs: motion.delayMs,
    intensityPercent: motion.intensityPercent,
    repeat: motion.repeat,
  };
}

export function writeStyle(style: TextStyle): TextStyle {
  return {
    bold: style.bold,
    italic: style.italic,
    spacingPercent: style.spacingPercent,
    opacityPercent: style.opacityPercent,
    gradient: style.gradient ? { ...style.gradient } : null,
    effect: style.effect ? { ...style.effect } : null,
    ...(style.background ? { background: { ...style.background } } : {}),
    ...(style.border ? { border: { ...style.border } } : {}),
    ...(style.outline ? { outline: { ...style.outline } } : {}),
    ...(style.upperCase === true ? { upperCase: true } : {}),
    ...(hasLineStyles(style.lines) ? { lines: style.lines?.map((line) => (line ? { ...line } : null)) } : {}),
  };
}
