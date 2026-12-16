import { wordSpans } from './caption-words';
import type { MeasureText, TextLayout } from './layout';

export interface PlacedWord {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface InkBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function placedWords(layout: TextLayout, measure: MeasureText): PlacedWord[] {
  return layout.lines.flatMap((line) =>
    wordSpans(line.text).map((span) => ({
      text: span.text,
      x: line.offsetX + measure(line.text.slice(0, span.start)),
      y: line.offsetY,
      width: measure(span.text),
      height: layout.lineHeight,
    })),
  );
}

export function inkBounds(layout: TextLayout): InkBounds {
  const written = layout.lines.filter((line) => line.width > 0);
  if (written.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...written.map((line) => line.offsetX));
  const right = Math.max(...written.map((line) => line.offsetX + line.width));
  const top = Math.min(...written.map((line) => line.offsetY));
  const bottom = Math.max(...written.map((line) => line.offsetY + (line.height ?? layout.lineHeight)));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
