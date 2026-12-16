export const BAR_WIDTH_PX = 4;
export const BAR_GAP_PX = 2;
export const MOST_BARS = 400;
const HEIGHT_SHARE = 0.9;
const OLDEST_ALPHA = 0.2;

export type PeakRing = { readonly values: Float32Array; head: number; count: number };

export type SoundLineContext = {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  clearRect: (x: number, y: number, width: number, height: number) => void;
  fillRect: (x: number, y: number, width: number, height: number) => void;
  beginPath: () => void;
  fill: () => void;
  roundRect?: (x: number, y: number, width: number, height: number, radii?: number) => void;
};

export type SoundLineSize = { width: number; height: number; ratio: number; colour: string };

export function createPeakRing(capacity: number = MOST_BARS): PeakRing {
  return { values: new Float32Array(capacity), head: 0, count: 0 };
}

export function pushPeak(ring: PeakRing, value: number): void {
  ring.values[ring.head] = value;
  ring.head = (ring.head + 1) % ring.values.length;
  if (ring.count < ring.values.length) ring.count += 1;
}

export function drawSoundLine(context: SoundLineContext, ring: PeakRing, size: SoundLineSize): void {
  const { width, height, ratio } = size;
  context.clearRect(0, 0, width, height);
  context.fillStyle = size.colour;
  const bar = BAR_WIDTH_PX * ratio;
  const step = (BAR_WIDTH_PX + BAR_GAP_PX) * ratio;
  const room = Math.floor((width + BAR_GAP_PX * ratio) / step);
  const shown = Math.min(ring.count, room);
  const capacity = ring.values.length;
  for (let age = 0; age < shown; age += 1) {
    const value = ring.values[(ring.head - 1 - age + capacity) % capacity] ?? 0;
    const tall = Math.max(bar, Math.min(1, Math.sqrt(value)) * height * HEIGHT_SHARE);
    const x = width - bar - age * step;
    const y = (height - tall) / 2;
    context.globalAlpha = 1 - (age / Math.max(1, room)) * (1 - OLDEST_ALPHA);
    if (context.roundRect) {
      context.beginPath();
      context.roundRect(x, y, bar, tall, bar / 2);
      context.fill();
    } else {
      context.fillRect(x, y, bar, tall);
    }
  }
  context.globalAlpha = 1;
}

export type SoundLineFrame = (time: number) => void;

export function createSoundLineFrame(
  context: SoundLineContext,
  ring: PeakRing,
  size: SoundLineSize,
  peak: () => number,
  barEveryMs: number,
): SoundLineFrame {
  let pending = 0;
  let last = -Infinity;
  return (time) => {
    const level = peak();
    if (level > pending) pending = level;
    if (time - last >= barEveryMs) {
      pushPeak(ring, pending);
      pending = 0;
      last = time;
    }
    drawSoundLine(context, ring, size);
  };
}
