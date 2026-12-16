import { LINE_HEIGHT_PER_BASE_SIZE, type TextAlignment } from './text-item';

export type MeasureText = (text: string) => number;

export interface LaidOutLine {
  readonly text: string;
  readonly width: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly height?: number;
}

export interface LineMetrics {
  readonly text: string;
  readonly measure: MeasureText;
  readonly size: number;
}

export interface TextLayout {
  readonly lines: readonly LaidOutLine[];
  readonly width: number;
  readonly height: number;
  readonly lineHeight: number;
  readonly baseSize: number;
}

const LINE_FEED = String.fromCharCode(10);
const CARRIAGE_RETURN = String.fromCharCode(13);
const HALF = 0.5;
const BOTH_SIDES = 2;

const OFFSET_BY_ALIGNMENT: Readonly<Record<TextAlignment, (boxWidth: number, lineWidth: number) => number>> = {
  left: () => 0,
  centre: (boxWidth, lineWidth) => (boxWidth - lineWidth) * HALF,
  right: (boxWidth, lineWidth) => boxWidth - lineWidth,
};

export function splitLines(words: string): string[] {
  return words
    .split(CARRIAGE_RETURN + LINE_FEED)
    .join(LINE_FEED)
    .split(CARRIAGE_RETURN)
    .join(LINE_FEED)
    .split(LINE_FEED);
}

export function layoutText(words: string, measure: MeasureText, align: TextAlignment, baseSize: number): TextLayout {
  const texts = splitLines(words);
  const widths = texts.map(measure);
  const width = widths.reduce((widest, lineWidth) => Math.max(widest, lineWidth), 0);
  const lineHeight = baseSize * LINE_HEIGHT_PER_BASE_SIZE;
  const offsetFor = OFFSET_BY_ALIGNMENT[align];
  const lines = texts.map((text, index) => ({
    text,
    width: widths[index],
    offsetX: offsetFor(width, widths[index]),
    offsetY: index * lineHeight,
  }));
  return { lines, width, height: lines.length * lineHeight, lineHeight, baseSize };
}

export function layoutSizedLines(metrics: readonly LineMetrics[], align: TextAlignment, baseSize: number): TextLayout {
  const widths = metrics.map((line) => line.measure(line.text));
  const width = widths.reduce((widest, lineWidth) => Math.max(widest, lineWidth), 0);
  const offsetFor = OFFSET_BY_ALIGNMENT[align];
  let top = 0;
  const lines = metrics.map((line, index) => {
    const height = line.size * LINE_HEIGHT_PER_BASE_SIZE;
    const placed = { text: line.text, width: widths[index], offsetX: offsetFor(width, widths[index]), offsetY: top, height };
    top += height;
    return placed;
  });
  return { lines, width, height: top, lineHeight: baseSize * LINE_HEIGHT_PER_BASE_SIZE, baseSize };
}

export function widenedLayout(layout: TextLayout, width: number, align: TextAlignment): TextLayout {
  if (!(width > layout.width)) return layout;
  const offsetFor = OFFSET_BY_ALIGNMENT[align];
  return { ...layout, width, lines: layout.lines.map((line) => ({ ...line, offsetX: offsetFor(width, line.width) })) };
}

export function withInkMargin(layout: TextLayout, margin: number): TextLayout {
  return {
    ...layout,
    lines: layout.lines.map((line) => ({ ...line, offsetX: line.offsetX + margin, offsetY: line.offsetY + margin })),
    width: layout.width + BOTH_SIDES * margin,
    height: layout.height + BOTH_SIDES * margin,
  };
}
