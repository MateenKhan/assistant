import type { BeatEdits } from '../beats/beat-marks';
import type { BeatPattern } from '../beatmaker/beat-pattern';

export type AddableLaneKind = 'video' | 'audio' | 'text';

export type LaneKind = AddableLaneKind | 'events';

export type SoundFrom = 'take' | 'file';

export type SoundSource = { readonly from: SoundFrom; readonly id: string };

export type FilmstripSource = { readonly mediaId: string; readonly url: string; readonly inMs: number; readonly rate: number };

export type PieceSound = { readonly source: SoundSource; readonly inMs: number; readonly rate: number };

export type LanePiece = {
  readonly id: string;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly name: string;
  readonly pictureUrl?: string;
  readonly sound?: PieceSound;
  readonly filmstrip?: FilmstripSource;
  readonly beats?: BeatEdits;
  readonly pattern?: { readonly beats: BeatPattern; readonly inMs: number };
  readonly keyframesMs?: readonly number[];
};

export type Lane = { readonly id: string; readonly kind: LaneKind; readonly pieces: readonly LanePiece[]; readonly off?: boolean };

export type IndexedLane = {
  readonly lane: Lane;
  readonly sorted: readonly LanePiece[];
  readonly longestMs: number;
};

export type Span = { readonly first: number; readonly last: number };
export type TimeWindow = { readonly fromMs: number; readonly toMs: number };

export const MS_PER_SECOND = 1000;
export const NOTHING_VISIBLE: Span = { first: 0, last: -1 };

const byStart = (a: LanePiece, b: LanePiece) => a.startMs - b.startMs;

export function indexLane(lane: Lane): IndexedLane {
  const sorted = [...lane.pieces].sort(byStart);
  let longestMs = 0;
  for (const piece of sorted) longestMs = Math.max(longestMs, piece.lengthMs);
  return { lane, sorted, longestMs };
}

export function firstStartAtOrAfter(sorted: readonly LanePiece[], ms: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (sorted[middle].startMs < ms) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function visibleSpan(indexed: IndexedLane, window: TimeWindow): Span {
  const { sorted, longestMs } = indexed;
  let first = firstStartAtOrAfter(sorted, window.fromMs - longestMs);
  while (first < sorted.length && sorted[first].startMs + sorted[first].lengthMs <= window.fromMs) first += 1;
  const last = firstStartAtOrAfter(sorted, window.toMs) - 1;
  return last < first ? NOTHING_VISIBLE : { first, last };
}

export function visibleRows(scrollTopPx: number, viewportPx: number, rowPx: number, laneCount: number, overscanRows: number): Span {
  if (laneCount === 0 || rowPx <= 0) return NOTHING_VISIBLE;
  const first = Math.max(0, Math.floor(scrollTopPx / rowPx) - overscanRows);
  const last = Math.min(laneCount - 1, Math.ceil((scrollTopPx + viewportPx) / rowPx) + overscanRows);
  return last < first ? NOTHING_VISIBLE : { first, last };
}

export function timeWindow(scrollLeftPx: number, viewportPx: number, pxPerSecond: number, overscanPx: number): TimeWindow {
  const pxPerMs = pxPerSecond / MS_PER_SECOND;
  return { fromMs: Math.max(0, (scrollLeftPx - overscanPx) / pxPerMs), toMs: (scrollLeftPx + viewportPx + overscanPx) / pxPerMs };
}

export function bucketOf(scrollPx: number, bucketPx: number): number {
  return bucketPx > 0 ? Math.floor(scrollPx / bucketPx) : 0;
}

export function mostPiecesInWindow(windowMs: number, shortestMs: number): number {
  return shortestMs > 0 ? Math.ceil(windowMs / shortestMs) + 1 : 0;
}

export function msAtPx(px: number, pxPerSecond: number): number {
  return (px * MS_PER_SECOND) / pxPerSecond;
}

export function pxAtMs(ms: number, pxPerSecond: number): number {
  return (ms * pxPerSecond) / MS_PER_SECOND;
}

export type ZoomLimits = { readonly minPxPerSecond: number; readonly maxPxPerSecond: number };

export function clampZoom(pxPerSecond: number, limits: ZoomLimits): number {
  return Math.min(limits.maxPxPerSecond, Math.max(limits.minPxPerSecond, pxPerSecond));
}

export function scrollKeepingTime(anchorMs: number, anchorOffsetPx: number, pxPerSecond: number): number {
  return Math.max(0, pxAtMs(anchorMs, pxPerSecond) - anchorOffsetPx);
}

export type TickPlan = { readonly stepMs: number; readonly firstMs: number; readonly count: number };

const TICK_STEPS_MS: readonly number[] = [100, 250, 500, 1000, 2000, 5000, 10000, 15000, 30000, 60000, 120000, 300000, 600000];

export function tickPlan(window: TimeWindow, pxPerSecond: number, minTickPx: number, filmMs: number): TickPlan {
  const stepMs = TICK_STEPS_MS.find((step) => pxAtMs(step, pxPerSecond) >= minTickPx) ?? TICK_STEPS_MS[TICK_STEPS_MS.length - 1];
  const firstMs = Math.ceil(window.fromMs / stepMs) * stepMs;
  const lastMs = Math.min(window.toMs, filmMs);
  const count = lastMs < firstMs ? 0 : Math.floor((lastMs - firstMs) / stepMs) + 1;
  return { stepMs, firstMs, count };
}

export type PiecePlace = { readonly laneIndex: number; readonly pieceIndex: number };

export function findPiece(lanes: readonly IndexedLane[], pieceId: string | null): PiecePlace | null {
  if (pieceId === null) return null;
  for (let laneIndex = 0; laneIndex < lanes.length; laneIndex += 1) {
    const pieceIndex = lanes[laneIndex].sorted.findIndex((piece) => piece.id === pieceId);
    if (pieceIndex >= 0) return { laneIndex, pieceIndex };
  }
  return null;
}

export type Step = 'left' | 'right' | 'up' | 'down';

function nearestInLane(indexed: IndexedLane, ms: number): number {
  const { sorted } = indexed;
  if (sorted.length === 0) return -1;
  const after = Math.min(sorted.length - 1, firstStartAtOrAfter(sorted, ms));
  const before = Math.max(0, after - 1);
  return Math.abs(sorted[before].startMs - ms) <= Math.abs(sorted[after].startMs - ms) ? before : after;
}

function firstFilledLane(lanes: readonly IndexedLane[], from: number, direction: number): PiecePlace | null {
  for (let laneIndex = from; laneIndex >= 0 && laneIndex < lanes.length; laneIndex += direction) {
    if (lanes[laneIndex].sorted.length > 0) return { laneIndex, pieceIndex: 0 };
  }
  return null;
}

export function stepPiece(lanes: readonly IndexedLane[], from: PiecePlace | null, step: Step): PiecePlace | null {
  if (!from) return firstFilledLane(lanes, 0, 1);
  const lane = lanes[from.laneIndex];
  if (step === 'left') return { laneIndex: from.laneIndex, pieceIndex: Math.max(0, from.pieceIndex - 1) };
  if (step === 'right') return { laneIndex: from.laneIndex, pieceIndex: Math.min(lane.sorted.length - 1, from.pieceIndex + 1) };
  const direction = step === 'up' ? -1 : 1;
  const ms = lane.sorted[from.pieceIndex].startMs;
  for (let laneIndex = from.laneIndex + direction; laneIndex >= 0 && laneIndex < lanes.length; laneIndex += direction) {
    const pieceIndex = nearestInLane(lanes[laneIndex], ms);
    if (pieceIndex >= 0) return { laneIndex, pieceIndex };
  }
  return from;
}

export function laneAtOffset(fromLane: number, offsetPx: number, rowPx: number, laneCount: number): number {
  return Math.min(laneCount - 1, Math.max(0, fromLane + Math.round(offsetPx / rowPx)));
}

export type TrimEdge = 'start' | 'end';

export function trimmedTime(piece: LanePiece, edge: TrimEdge, shiftMs: number, shortestMs: number): number {
  if (edge === 'start') return Math.max(0, Math.min(piece.startMs + piece.lengthMs - shortestMs, piece.startMs + shiftMs));
  return Math.max(piece.startMs + shortestMs, piece.startMs + piece.lengthMs + shiftMs);
}
