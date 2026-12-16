import { type LineMetrics, type MeasureText, splitLines } from './layout';
import { LINE_SIZE_NEUTRAL_PERCENT, type LineStyles, lineStyleAt } from './line-styles';
import type { LineLook } from './rich-plan';

export type LineDefaults = {
  readonly colour: string;
  readonly bold: boolean;
  readonly spacingPercent: number;
  readonly upperCase: boolean;
};

export type LineFont = (sizePx: number, bold: boolean) => string;

export type LineMeasure = (font: string, spacingPx: number) => MeasureText;

export type PreparedLines = {
  readonly metrics: readonly LineMetrics[];
  readonly looks: readonly LineLook[];
};

const PERCENT = 100;

export function preparedLines(
  words: string,
  lines: LineStyles | undefined,
  defaults: LineDefaults,
  baseSize: number,
  fontFor: LineFont,
  measureFor: LineMeasure,
): PreparedLines {
  const texts = splitLines(words);
  const metrics: LineMetrics[] = [];
  const looks: LineLook[] = [];
  for (let index = 0; index < texts.length; index += 1) {
    const own = lineStyleAt(lines, index);
    const size = (baseSize * (own?.sizePercent ?? LINE_SIZE_NEUTRAL_PERCENT)) / PERCENT;
    const spacingPercent = own?.spacingPercent ?? defaults.spacingPercent;
    const font = fontFor(size, own?.bold ?? defaults.bold);
    const measure = measureFor(font, (spacingPercent / PERCENT) * size);
    const upper = own?.upperCase ?? defaults.upperCase;
    metrics.push({ text: upper ? texts[index].toUpperCase() : texts[index], measure, size });
    looks.push({ font, colour: own?.colour ?? defaults.colour, measure, spaced: spacingPercent !== 0 });
  }
  return { metrics, looks };
}
