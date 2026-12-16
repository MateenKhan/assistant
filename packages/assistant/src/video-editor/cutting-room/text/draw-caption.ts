import type { TextLayout } from './layout';
import type { TextLook, TextShadow } from './text-look';
import { inkBounds, type PlacedWord } from './word-boxes';

export interface CaptionDrawing {
  readonly look: TextLook;
  readonly highlight: string;
  readonly words: readonly PlacedWord[];
  readonly baseSize: number;
}

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

const BOTH_SIDES = 2;
const NO_SHADOW = 'transparent';

function roundedBox(context: Context2d, rect: Rect, padding: number, radius: number, colour: string): void {
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(rect.x - padding, rect.y - padding, rect.width + BOTH_SIDES * padding, rect.height + BOTH_SIDES * padding, radius);
  context.fill();
}

function castShadow(context: Context2d, shadow: TextShadow | null, baseSize: number, scale: number): void {
  context.shadowColor = shadow ? shadow.colour : NO_SHADOW;
  context.shadowBlur = shadow ? shadow.blurPerBaseSize * baseSize * scale : 0;
  context.shadowOffsetY = shadow ? shadow.dropPerBaseSize * baseSize * scale : 0;
}

function inkOf(caption: CaptionDrawing, colour: string, lit: boolean): string {
  if (!lit) return colour;
  return caption.look.wordBox ? caption.look.wordBox.ink : caption.highlight;
}

export function drawCaption(context: Context2d, layout: TextLayout, colour: string, caption: CaptionDrawing, scale: number, highlight: number): void {
  const { look, baseSize } = caption;
  if (look.box) roundedBox(context, inkBounds(layout), look.box.paddingPerBaseSize * baseSize, look.box.radiusPerBaseSize * baseSize, look.box.colour);
  context.lineJoin = 'round';
  caption.words.forEach((word, index) => {
    const lit = index === highlight;
    if (lit && look.wordBox) roundedBox(context, word, look.wordBox.paddingPerBaseSize * baseSize, look.wordBox.radiusPerBaseSize * baseSize, caption.highlight);
    castShadow(context, look.shadow, baseSize, scale);
    if (look.outline) {
      context.strokeStyle = look.outline.colour;
      context.lineWidth = BOTH_SIDES * look.outline.widthPerBaseSize * baseSize;
      context.strokeText(word.text, word.x, word.y);
    }
    context.fillStyle = inkOf(caption, colour, lit);
    context.fillText(word.text, word.x, word.y);
    castShadow(context, null, baseSize, scale);
  });
}
