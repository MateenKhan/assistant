import { clampUnit } from '../text/motion/easing';

export type OverlayContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface OverlayBox {
  readonly width: number;
  readonly height: number;
}

export interface OverlayPaint {
  readonly words: string;
  readonly ink: string;
  readonly accent: string;
  readonly family: string;
}

export type OverlayDraw = (context: OverlayContext, box: OverlayBox, progress: number, paint: OverlayPaint) => void;

export type OverlayState = (progress: number, words: string) => string;

export const FULL_TURN = 2 * Math.PI;
export const QUARTER_TURN = Math.PI / 2;
export const HALF = 0.5;
export const PERCENT = 100;

const BOLD_WEIGHT = 700;
const FALLBACK_FAMILY = 'sans-serif';
const PILL_PAD_PER_SIZE = 0.6;
const PILL_HEIGHT_PER_SIZE = 1.6;
const SHRINK_FLOOR = 0.2;
const LINE_BREAK = '\n';
const ARROW_SPREAD_RADIANS = Math.PI / 6;

let leastTextUnits = 0;

export function withLeastText<T>(units: number, paint: () => T): T {
  const was = leastTextUnits;
  leastTextUnits = units;
  try {
    return paint();
  } finally {
    leastTextUnits = was;
  }
}

function shownSize(sizeUnits: number): number {
  return Math.max(sizeUnits, leastTextUnits);
}

export function phase(progress: number, from: number, to: number): number {
  return clampUnit((progress - from) / (to - from));
}

export function percentOf(share: number): number {
  return Math.round(clampUnit(share) * PERCENT);
}

export function linesOf(words: string): string[] {
  return words
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function fontOf(sizeUnits: number, family: string): string {
  return `${BOLD_WEIGHT} ${shownSize(sizeUnits)}px "${family}", ${FALLBACK_FAMILY}`;
}

export function fittedSize(context: OverlayContext, text: string, sizeUnits: number, maxWidth: number, family: string): number {
  context.font = fontOf(sizeUnits, family);
  const width = context.measureText(text).width;
  if (width <= maxWidth || width <= 0) return sizeUnits;
  return Math.max(sizeUnits * SHRINK_FLOOR, (sizeUnits * maxWidth) / width);
}

export function roundedRect(context: OverlayContext, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.arcTo(x + width, y, x + width, y + r, r);
  context.lineTo(x + width, y + height - r);
  context.arcTo(x + width, y + height, x + width - r, y + height, r);
  context.lineTo(x + r, y + height);
  context.arcTo(x, y + height, x, y + height - r, r);
  context.lineTo(x, y + r);
  context.arcTo(x, y, x + r, y, r);
  context.closePath();
}

export function centredText(context: OverlayContext, text: string, x: number, y: number, sizeUnits: number, family: string, colour: string): void {
  context.font = fontOf(sizeUnits, family);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = colour;
  context.fillText(text, x, y);
}

export function pillWidth(context: OverlayContext, text: string, sizeUnits: number, family: string): number {
  context.font = fontOf(sizeUnits, family);
  return context.measureText(text).width + pillPad(sizeUnits);
}

export function pillPad(sizeUnits: number): number {
  return 2 * PILL_PAD_PER_SIZE * shownSize(sizeUnits);
}

export function pill(context: OverlayContext, text: string, centreX: number, centreY: number, sizeUnits: number, paint: OverlayPaint): void {
  if (text.length === 0) return;
  const width = pillWidth(context, text, sizeUnits, paint.family);
  const height = PILL_HEIGHT_PER_SIZE * shownSize(sizeUnits);
  roundedRect(context, centreX - width / 2, centreY - height / 2, width, height, height / 2);
  context.fillStyle = paint.accent;
  context.fill();
  centredText(context, text, centreX, centreY, sizeUnits, paint.family, paint.ink);
}

export function fittedPill(context: OverlayContext, text: string, centreX: number, centreY: number, sizeUnits: number, maxWidth: number, paint: OverlayPaint): void {
  const room = maxWidth - pillPad(sizeUnits);
  pill(context, text, centreX, centreY, fittedSize(context, text, sizeUnits, room, paint.family), paint);
}

export function arrowHead(context: OverlayContext, tipX: number, tipY: number, angle: number, length: number, colour: string): void {
  const spread = ARROW_SPREAD_RADIANS;
  context.beginPath();
  context.moveTo(tipX, tipY);
  context.lineTo(tipX - length * Math.cos(angle - spread), tipY - length * Math.sin(angle - spread));
  context.lineTo(tipX - length * Math.cos(angle + spread), tipY - length * Math.sin(angle + spread));
  context.closePath();
  context.fillStyle = colour;
  context.fill();
}

export function withAlpha(context: OverlayContext, alpha: number, paint: () => void): void {
  if (alpha <= 0) return;
  context.save();
  context.globalAlpha *= alpha;
  paint();
  context.restore();
}

export function scaledAbout(context: OverlayContext, x: number, y: number, scale: number, paint: () => void): void {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.translate(-x, -y);
  paint();
  context.restore();
}
