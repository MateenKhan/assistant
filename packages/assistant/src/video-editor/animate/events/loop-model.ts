export type LoopKind = 'colour' | 'doors' | 'drawers' | 'everything' | 'look' | 'flash';

export type TextLoopKind = Extract<LoopKind, 'look' | 'flash'>;

export type LoopPalette =
  | { readonly kind: 'rainbow' }
  | { readonly kind: 'shades'; readonly base: string }
  | { readonly kind: 'blend'; readonly from: string; readonly to: string }
  | { readonly kind: 'list'; readonly colours: readonly string[] };

export type LoopTiming = { readonly kind: 'even' } | { readonly kind: 'beats'; readonly every: number };

export type EventLoop = {
  readonly id: string;
  readonly kind: LoopKind;
  readonly cupboardId: string;
  readonly startSeconds: number;
  readonly endSeconds: number;
  readonly count: number;
  readonly timing: LoopTiming;
  readonly palette: LoopPalette;
  readonly overrides: Readonly<Record<number, string>>;
  readonly eventIds: readonly number[];
};

export const LOOP_KINDS: readonly LoopKind[] = ['colour', 'look', 'flash', 'doors', 'drawers', 'everything'];

export function isTextLoop(kind: LoopKind): kind is TextLoopKind {
  return kind === 'look' || kind === 'flash';
}

export function usesColours(kind: LoopKind): boolean {
  return kind === 'colour' || kind === 'look';
}
export const MIN_LOOP_COUNT = 2;
export const MAX_LOOP_COUNT = 200;
export const MIN_LOOP_SECONDS = 0.5;
export const DEFAULT_LOOP_COUNT = 12;
export const DEFAULT_LOOP_SECONDS = 6;
export const MAX_BEAT_EVERY = 16;

const HUE_TURN_DEG = 360;
const RAINBOW_SATURATION = 0.72;
const RAINBOW_LIGHTNESS = 0.52;
const SHADE_LIGHTEST = 0.85;
const SHADE_DARKEST = 0.18;
const HEX_BASE = 16;
const BYTE = 255;
const FALLBACK_LOOP_COLOUR = '#ffffff';
const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

const LOOK_SPAN = 100;

export function lookOfColour(hex: string): Readonly<Record<string, string>> {
  const [r, g, b] = rgbOf(hex);
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const scaled = (value: number): string => String(Math.round(Math.max(-1, Math.min(1, value)) * LOOK_SPAN));
  return {
    brightness: scaled(most + least - 1),
    contrast: scaled((most - least) / 2),
    saturation: scaled((most - least) * 2 - 1),
    warmth: scaled(r - b),
  };
}

export function isHexColour(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOUR.test(value);
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function hexOf(rgb: readonly [number, number, number]): string {
  return `#${rgb
    .map((part) =>
      Math.round(clampUnit(part) * BYTE)
        .toString(HEX_BASE)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function rgbOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), HEX_BASE);
  return [((value >> 16) & BYTE) / BYTE, ((value >> 8) & BYTE) / BYTE, (value & BYTE) / BYTE];
}

function hslToRgb(hueDeg: number, saturation: number, lightness: number): [number, number, number] {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const sector = (((hueDeg % HUE_TURN_DEG) + HUE_TURN_DEG) % HUE_TURN_DEG) / 60;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const lift = lightness - chroma / 2;
  const table: readonly [number, number, number][] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ];
  const [r, g, b] = table[Math.min(5, Math.floor(sector))];
  return [r + lift, g + lift, b + lift];
}

function hueSaturationOf(hex: string): {
  readonly hue: number;
  readonly saturation: number;
} {
  const [r, g, b] = rgbOf(hex);
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const spread = most - least;
  if (spread === 0) return { hue: 0, saturation: 0 };
  const lightness = (most + least) / 2;
  const saturation = spread / (1 - Math.abs(2 * lightness - 1));
  const hue = most === r ? ((g - b) / spread) % 6 : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return { hue: hue * 60, saturation: clampUnit(saturation) };
}

function share(index: number, count: number): number {
  return count < 2 ? 0 : index / (count - 1);
}

export function paletteColours(palette: LoopPalette, count: number): string[] {
  const steps = Array.from({ length: Math.max(0, count) }, (_, index) => index);
  if (palette.kind === 'rainbow')
    return steps.map((index) => hexOf(hslToRgb((index * HUE_TURN_DEG) / Math.max(1, count), RAINBOW_SATURATION, RAINBOW_LIGHTNESS)));
  if (palette.kind === 'shades') {
    const { hue, saturation } = hueSaturationOf(palette.base);
    return steps.map((index) => hexOf(hslToRgb(hue, saturation, SHADE_LIGHTEST + (SHADE_DARKEST - SHADE_LIGHTEST) * share(index, count))));
  }
  if (palette.kind === 'blend') {
    const from = rgbOf(palette.from);
    const to = rgbOf(palette.to);
    return steps.map((index) => {
      const t = share(index, count);
      return hexOf([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]);
    });
  }
  const list = palette.colours.length > 0 ? palette.colours : [FALLBACK_LOOP_COLOUR];
  return steps.map((index) => list[index % list.length]);
}

export function loopColours(loop: Pick<EventLoop, 'palette' | 'count' | 'overrides'>): string[] {
  return paletteColours(loop.palette, loop.count).map((colour, index) => loop.overrides[index] ?? colour);
}

export function evenTimes(startSeconds: number, endSeconds: number, count: number): number[] {
  const span = Math.max(0, endSeconds - startSeconds);
  return Array.from({ length: Math.max(0, count) }, (_, index) => startSeconds + (span * index) / Math.max(1, count));
}

export function beatTimes(beatsSeconds: readonly number[], startSeconds: number, endSeconds: number, every: number): number[] {
  const inside = beatsSeconds.filter((beat) => beat >= startSeconds && beat < endSeconds);
  const step = Math.max(1, Math.round(every));
  return inside.filter((_, index) => index % step === 0);
}

export function loopTimes(
  loop: Pick<EventLoop, 'startSeconds' | 'endSeconds' | 'count' | 'timing'>,
  beatsSeconds: readonly number[],
): number[] {
  return loop.timing.kind === 'beats'
    ? beatTimes(beatsSeconds, loop.startSeconds, loop.endSeconds, loop.timing.every)
    : evenTimes(loop.startSeconds, loop.endSeconds, loop.count);
}

export function clampedCount(count: number): number {
  return Number.isFinite(count) ? Math.min(MAX_LOOP_COUNT, Math.max(MIN_LOOP_COUNT, Math.round(count))) : MIN_LOOP_COUNT;
}

export const LOOP_KIND_NAMES: Readonly<Record<LoopKind, string>> = {
  colour: 'Colour change',
  doors: 'Doors open and close',
  drawers: 'Drawers open and close',
  everything: 'Doors and drawers',
  look: 'Colour look',
  flash: 'Flash',
};

export const PALETTE_NAMES: Readonly<Record<LoopPalette['kind'], string>> = {
  rainbow: 'Rainbow',
  shades: 'Shades of one colour',
  blend: 'Blend two colours',
  list: 'My own list',
};
