import { captionLook } from './caption-item';
import { NO_WORD } from './caption-timing';
import { captionWords } from './caption-words';
import { type CaptionDrawing, drawCaption } from './draw-caption';
import { drawRich, type GlyphReport } from './draw-rich';
import type { FontRow } from './font-catalogue';
import { canvasFont } from './font-stack';
import { balancedLines } from './ghost-editor/balanced-lines';
import { layoutSizedLines, layoutText, type MeasureText, type TextLayout, widenedLayout, withInkMargin } from './layout';
import { hasLineStyles } from './line-styles';
import { DEFAULT_MOTION } from './motion/text-motion';
import { isRichItem } from './rich-item';
import { type RichText, richPlan } from './rich-plan';
import { styledLook } from './style-look';
import { preparedLines } from './styled-lines';
import { INK_MARGIN_PER_BASE_SIZE, type TextItem } from './text-item';
import { PLAIN_LOOK } from './text-look';
import { PLAIN_STYLE } from './text-style';
import { placedWords } from './word-boxes';

export interface TextMatrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

export interface TextDrawing {
  readonly layout: TextLayout;
  readonly font: string;
  readonly colour: string;
  readonly caption?: CaptionDrawing;
  readonly rich?: RichText;
}

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const BOLD_WEIGHT = 'bold';
const ITALIC_STYLE = 'italic';
const BOTH_SIDES = 2;
const PERCENT = 100;
const LINE_FEED = String.fromCharCode(10);

export function canvasMeasure(context: Context2d, font: string): MeasureText {
  return (text) => {
    context.save();
    context.font = font;
    const width = context.measureText(text).width;
    context.restore();
    return width;
  };
}

function spacedMeasure(measure: MeasureText, spacingPx: number): MeasureText {
  if (spacingPx === 0) return measure;
  return (text) => measure(text) + spacingPx * Array.from(text).length;
}

function captionText(words: string, measure: MeasureText, maxWidth: number, baseSize: number): string {
  if (words.includes(LINE_FEED) || !(maxWidth > 0)) return words;
  return balancedLines(captionWords(words), measure, maxWidth, baseSize).join(LINE_FEED);
}

function prepareCaption(context: Context2d, item: TextItem, row: FontRow, baseSize: number, boxWidth: number): TextDrawing | null {
  const look = captionLook(item);
  if (!look || !item.caption) return null;
  const font = look.bold ? `${BOLD_WEIGHT} ${canvasFont(row, baseSize)}` : canvasFont(row, baseSize);
  const measure = canvasMeasure(context, font);
  const words = look.upperCase ? item.words.toUpperCase() : item.words;
  const margin = baseSize * INK_MARGIN_PER_BASE_SIZE;
  const measured = layoutText(captionText(words, measure, boxWidth - BOTH_SIDES * margin, baseSize), measure, item.align, baseSize);
  const layout = withInkMargin(widenedLayout(measured, boxWidth - BOTH_SIDES * margin, item.align), margin);
  return {
    layout,
    font,
    colour: item.colour,
    caption: { look, highlight: item.caption.highlight, words: placedWords(layout, measure), baseSize },
  };
}

function prepareRich(context: Context2d, item: TextItem, row: FontRow, baseSize: number, boxWidth: number): TextDrawing {
  const style = item.style ?? PLAIN_STYLE;
  const look = styledLook(captionLook(item) ?? PLAIN_LOOK, style);
  const motion = item.motion ?? DEFAULT_MOTION;
  const weight = look.bold || style.bold ? `${BOLD_WEIGHT} ` : '';
  const slant = style.italic ? `${ITALIC_STYLE} ` : '';
  const font = `${slant}${weight}${canvasFont(row, baseSize)}`;
  const measure = spacedMeasure(canvasMeasure(context, font), (style.spacingPercent / PERCENT) * baseSize);
  const words = look.upperCase ? item.words.toUpperCase() : item.words;
  const margin = baseSize * INK_MARGIN_PER_BASE_SIZE;
  if (!item.caption && hasLineStyles(style.lines)) {
    const prepared = preparedLines(
      item.words,
      style.lines,
      { colour: item.colour, bold: look.bold || style.bold, spacingPercent: style.spacingPercent, upperCase: look.upperCase },
      baseSize,
      (sizePx, bold) => `${slant}${bold ? `${BOLD_WEIGHT} ` : ''}${canvasFont(row, sizePx)}`,
      (lineFont, spacingPx) => spacedMeasure(canvasMeasure(context, lineFont), spacingPx),
    );
    const layout = withInkMargin(layoutSizedLines(prepared.metrics, item.align, baseSize), margin);
    const rich = richPlan({ layout, measure, font, colour: item.colour, highlight: null, look, style, motion, lineLooks: prepared.looks });
    return { layout, font, colour: item.colour, rich };
  }
  const inner = boxWidth - BOTH_SIDES * margin;
  const measured = item.caption
    ? widenedLayout(layoutText(captionText(words, measure, inner, baseSize), measure, item.align, baseSize), inner, item.align)
    : layoutText(words, measure, item.align, baseSize);
  const layout = withInkMargin(measured, margin);
  const rich = richPlan({ layout, measure, font, colour: item.colour, highlight: item.caption?.highlight ?? null, look, style, motion });
  const caption = item.caption ? { look, highlight: item.caption.highlight, words: rich.words, baseSize } : undefined;
  return { layout, font, colour: item.colour, rich, ...(caption ? { caption } : {}) };
}

export function prepareTextDrawing(context: Context2d, item: TextItem, row: FontRow, baseSize: number, captionBoxWidth = 0): TextDrawing {
  if (isRichItem(item)) return prepareRich(context, item, row, baseSize, captionBoxWidth);
  const caption = prepareCaption(context, item, row, baseSize, captionBoxWidth);
  if (caption) return caption;
  const font = canvasFont(row, baseSize);
  const layout = withInkMargin(
    layoutText(item.words, canvasMeasure(context, font), item.align, baseSize),
    baseSize * INK_MARGIN_PER_BASE_SIZE,
  );
  return { layout, font, colour: item.colour };
}

export function drawText(context: Context2d, drawing: TextDrawing, matrix: TextMatrix, highlight = NO_WORD): void {
  context.save();
  context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  context.font = drawing.font;
  context.fillStyle = drawing.colour;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  if (drawing.caption) drawCaption(context, drawing.layout, drawing.colour, drawing.caption, Math.hypot(matrix.a, matrix.b), highlight);
  else for (const line of drawing.layout.lines) context.fillText(line.text, line.offsetX, line.offsetY);
  context.restore();
}

export function drawTextAt(
  context: Context2d,
  drawing: TextDrawing,
  matrix: TextMatrix,
  localMs: number,
  pieceMs: number,
  highlight = NO_WORD,
  report?: GlyphReport,
): void {
  if (drawing.rich) drawRich(context, drawing.rich, matrix, localMs, pieceMs, report);
  else drawText(context, drawing, matrix, highlight);
}
