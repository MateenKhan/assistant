import { captionStyle, FIRST_CAPTION_STYLE } from './caption-styles';
import { FIRST_FONT, fontRow } from './font-catalogue';
import { splitLines } from './layout';
import { keptLineStyles } from './line-styles';
import { readMotion, readStyle, writeMotion, writeStyle } from './saved-motion';
import { type CaptionFields, DEFAULT_TEXT_ITEM, TEXT_ALIGNMENTS, type TextAlignment, type TextItem } from './text-item';
import type { TextStyle } from './text-style';

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAlignment(value: unknown): value is TextAlignment {
  return TEXT_ALIGNMENTS.includes(value as TextAlignment);
}

function isColour(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOUR.test(value);
}

function readCaption(saved: unknown): CaptionFields | null {
  if (!isRecord(saved)) return null;
  const { styleId, highlight } = saved;
  const style = typeof styleId === 'string' ? captionStyle(styleId) : undefined;
  return {
    styleId: (style ?? FIRST_CAPTION_STYLE).id,
    highlight: isColour(highlight) ? highlight : (style ?? FIRST_CAPTION_STYLE).highlight,
  };
}

export function readTextItem(saved: unknown): TextItem {
  if (!isRecord(saved)) return DEFAULT_TEXT_ITEM;
  const { words, fontId, colour, align } = saved;
  const item: TextItem = {
    words: typeof words === 'string' ? words : DEFAULT_TEXT_ITEM.words,
    fontId: typeof fontId === 'string' && fontRow(fontId) ? fontId : FIRST_FONT.id,
    colour: isColour(colour) ? colour : DEFAULT_TEXT_ITEM.colour,
    align: isAlignment(align) ? align : DEFAULT_TEXT_ITEM.align,
  };
  const caption = readCaption(saved.caption);
  const motion = readMotion(saved.motion);
  const style = readStyle(saved.style);
  return { ...item, ...(caption ? { caption } : {}), ...(motion ? { motion } : {}), ...(style ? { style } : {}) };
}

function withTypedLines(style: TextStyle, words: string): TextStyle {
  if (!style.lines) return style;
  const { lines, ...rest } = style;
  const kept = keptLineStyles(lines, splitLines(words).length);
  return kept ? { ...rest, lines: kept } : rest;
}

export function writeTextItem(item: TextItem): TextItem {
  const written: TextItem = { words: item.words, fontId: item.fontId, colour: item.colour, align: item.align };
  return {
    ...written,
    ...(item.caption ? { caption: { styleId: item.caption.styleId, highlight: item.caption.highlight } } : {}),
    ...(item.motion ? { motion: writeMotion(item.motion) } : {}),
    ...(item.style ? { style: writeStyle(withTypedLines(item.style, item.words)) } : {}),
  };
}
