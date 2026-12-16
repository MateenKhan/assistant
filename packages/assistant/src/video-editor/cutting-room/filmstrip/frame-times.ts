export const FRAME_EVERY_MS = 1000;
export const MOST_FRAMES = 24;
const MS_PER_SECOND = 1000;
const HALF = 2;

export function frameCount(durationMs: number): number {
  if (!(durationMs > 0)) return 0;
  return Math.min(MOST_FRAMES, Math.max(1, Math.ceil(durationMs / FRAME_EVERY_MS)));
}

export function sampleTimesMs(durationMs: number): number[] {
  const count = frameCount(durationMs);
  const stepMs = count > 0 ? durationMs / count : 0;
  return Array.from({ length: count }, (_, index) => (index + 1 / HALF) * stepMs);
}

export function frameIndexAt(sourceMs: number, durationMs: number): number {
  const count = frameCount(durationMs);
  if (count === 0) return -1;
  const index = Math.floor((Math.max(0, sourceMs) / durationMs) * count);
  return Math.min(count - 1, index);
}

export type Tile = { readonly leftPx: number; readonly frame: number };

export function tilesFor(widthPx: number, tileWidthPx: number, inMs: number, rate: number, pxPerSecond: number, durationMs: number): Tile[] {
  if (!(widthPx > 0) || !(tileWidthPx > 0) || !(pxPerSecond > 0)) return [];
  const tiles: Tile[] = [];
  for (let leftPx = 0; leftPx < widthPx; leftPx += tileWidthPx) {
    const middlePx = Math.min(widthPx, leftPx + tileWidthPx / HALF);
    const sourceMs = inMs + (middlePx / pxPerSecond) * MS_PER_SECOND * rate;
    tiles.push({ leftPx, frame: frameIndexAt(sourceMs, durationMs) });
  }
  return tiles;
}
