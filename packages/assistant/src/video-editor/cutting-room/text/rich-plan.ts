import { wordSpans } from './caption-words';
import type { MeasureText, TextLayout } from './layout';
import type { TextMotion } from './motion/text-motion';
import type { TextLook } from './text-look';
import type { TextStyle } from './text-style';
import { type InkBounds, inkBounds, type PlacedWord } from './word-boxes';

export interface RichGlyph {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly group: number;
  readonly word: number;
  readonly firstOfWord: boolean;
  readonly line?: number;
}

export interface RichGroup {
  readonly centreX: number;
  readonly centreY: number;
  readonly relIdx: number;
  readonly word: number;
}

export interface RichText {
  readonly glyphs: readonly RichGlyph[];
  readonly groups: readonly RichGroup[];
  readonly words: readonly PlacedWord[];
  readonly lettersPerWord: readonly number[];
  readonly ink: InkBounds;
  readonly width: number;
  readonly height: number;
  readonly baseSize: number;
  readonly font: string;
  readonly colour: string;
  readonly highlight: string | null;
  readonly look: TextLook;
  readonly style: TextStyle;
  readonly motion: TextMotion;
  readonly lineLooks?: readonly LineLook[];
}

export interface LineLook {
  readonly font: string;
  readonly colour: string;
  readonly measure: MeasureText;
  readonly spaced: boolean;
}

export type RichInput = {
  readonly layout: TextLayout;
  readonly measure: MeasureText;
  readonly font: string;
  readonly colour: string;
  readonly highlight: string | null;
  readonly look: TextLook;
  readonly style: TextStyle;
  readonly motion: TextMotion;
  readonly lineLooks?: readonly LineLook[];
};

const HALF = 0.5;

type Draft = { text: string; x: number; y: number; width: number; height: number; word: number; firstOfWord: boolean; line?: number };

function drafts(layout: TextLayout, plainMeasure: MeasureText, byLetter: boolean, lineLooks?: readonly LineLook[]): Draft[] {
  const found: Draft[] = [];
  let word = 0;
  for (let lineIndex = 0; lineIndex < layout.lines.length; lineIndex += 1) {
    const line = layout.lines[lineIndex];
    const lineLook = lineLooks?.[lineIndex];
    const measure = lineLook?.measure ?? plainMeasure;
    const height = line.height ?? layout.lineHeight;
    const tag = lineLook ? { line: lineIndex } : {};
    for (const span of wordSpans(line.text)) {
      const left = line.offsetX + measure(line.text.slice(0, span.start));
      if (!byLetter)
        found.push({ text: span.text, x: left, y: line.offsetY, width: measure(span.text), height, word, firstOfWord: true, ...tag });
      else {
        let before = '';
        for (const letter of Array.from(span.text)) {
          found.push({
            text: letter,
            x: left + measure(before),
            y: line.offsetY,
            width: measure(letter),
            height,
            word,
            firstOfWord: before === '',
            ...tag,
          });
          before += letter;
        }
      }
      word += 1;
    }
  }
  return found;
}

function groupKey(motion: TextMotion, draft: Draft, index: number): number {
  if (motion.unit === 'whole') return 0;
  if (motion.unit === 'letter') return index;
  return draft.word;
}

export function richPlan(input: RichInput): RichText {
  const { layout, measure, motion, style, lineLooks } = input;
  const byLetter = motion.unit === 'letter' || style.spacingPercent !== 0 || (lineLooks?.some((line) => line.spaced) ?? false);
  const found = drafts(layout, measure, byLetter, lineLooks);
  const keys = found.map((draft, index) => groupKey(motion, draft, index));
  const distinct = [...new Set(keys)];
  const groupIndex = new Map(distinct.map((key, index) => [key, index]));
  const ink = inkBounds(layout);
  const glyphs = found.map((draft, index) => ({ ...draft, group: groupIndex.get(keys[index]) ?? 0 }));
  const boxes = distinct.map(() => ({
    left: Number.POSITIVE_INFINITY,
    right: Number.NEGATIVE_INFINITY,
    top: Number.POSITIVE_INFINITY,
    bottom: Number.NEGATIVE_INFINITY,
    word: 0,
  }));
  const wordDrafts: { text: string; x: number; y: number; right: number; height: number }[] = [];
  for (let index = glyphs.length - 1; index >= 0; index -= 1) {
    const glyph = glyphs[index];
    const box = boxes[glyph.group];
    box.left = Math.min(box.left, glyph.x);
    box.right = Math.max(box.right, glyph.x + glyph.width);
    box.top = Math.min(box.top, glyph.y);
    box.bottom = Math.max(box.bottom, glyph.y + glyph.height);
    box.word = glyph.word;
  }
  for (const glyph of glyphs) {
    const known = wordDrafts[glyph.word];
    if (known) {
      known.text += glyph.text;
      known.right = Math.max(known.right, glyph.x + glyph.width);
    } else wordDrafts[glyph.word] = { text: glyph.text, x: glyph.x, y: glyph.y, right: glyph.x + glyph.width, height: glyph.height };
  }
  const whole = motion.unit === 'whole';
  const groups: RichGroup[] = boxes.map((box, index) => ({
    centreX: whole ? ink.x + ink.width * HALF : (box.left + box.right) * HALF,
    centreY: whole ? ink.y + ink.height * HALF : (box.top + box.bottom) * HALF,
    relIdx: index / Math.max(1, distinct.length - 1),
    word: box.word,
  }));
  const words: PlacedWord[] = wordDrafts.map((draft) => ({
    text: draft.text,
    x: draft.x,
    y: draft.y,
    width: draft.right - draft.x,
    height: draft.height,
  }));
  return {
    glyphs,
    groups,
    words,
    lettersPerWord: words.map((word) => Array.from(word.text).length),
    ink,
    width: layout.width,
    height: layout.height,
    baseSize: layout.baseSize,
    font: input.font,
    colour: input.colour,
    highlight: input.highlight,
    look: input.look,
    style,
    motion,
    ...(lineLooks ? { lineLooks } : {}),
  };
}
