import { FITTED_SCALE_PERCENT, type Placement } from '../placement/placement';
import { containScale, frameShortSide, type Size } from '../placement/placement-geometry';

export const FIT_MODES = ['fit', 'fill', 'blur'] as const;
export type FitMode = (typeof FIT_MODES)[number];

export const ZOOM_DIRECTIONS = ['in', 'out'] as const;
export type ZoomDirection = (typeof ZOOM_DIRECTIONS)[number];

export const PAN_DIRECTIONS = ['none', 'left', 'right', 'up', 'down'] as const;
export type PanDirection = (typeof PAN_DIRECTIONS)[number];

export type SlowZoom = { readonly direction: ZoomDirection; readonly pan: PanDirection };

export type PieceFraming = { readonly fit?: FitMode; readonly slowZoom?: SlowZoom; readonly reversed?: boolean };

export const DEFAULT_FIT: FitMode = 'fit';
export const SLOW_ZOOM_MOST = 1.3;
const BOX_BLUR_RADIUS_PX = 20;
const BOX_BLUR_POWER = 2;
const BLUR_REFERENCE_SHORT_SIDE_PX = 1080;
const BLUR_DARKEN = 0.15;
const BOX_VARIANCE_DIVISOR = 12;
const HALF = 0.5;
const EASE_SQUARE = 3;
const EASE_CUBE = 2;
const BLUR_EDGE_SIGMAS = 3;

export const BLURRED_SIDES_BRIGHTNESS = 1 - BLUR_DARKEN;

function boxBlurSigma(radius: number, passes: number): number {
  const width = 2 * radius + 1;
  return Math.sqrt((passes * (width * width - 1)) / BOX_VARIANCE_DIVISOR);
}

export const BLUR_SHARE_OF_SHORT_SIDE = boxBlurSigma(BOX_BLUR_RADIUS_PX, BOX_BLUR_POWER) / BLUR_REFERENCE_SHORT_SIDE_PX;

export function blurPixels(frame: Size): number {
  return BLUR_SHARE_OF_SHORT_SIDE * frameShortSide(frame);
}

export function backdropMarginPx(frame: Size): number {
  return BLUR_EDGE_SIGMAS * blurPixels(frame);
}

export function blurredSidesFilter(frame: Size): string {
  return `blur(${blurPixels(frame)}px) brightness(${BLURRED_SIDES_BRIGHTNESS})`;
}

export function fitOf(piece: PieceFraming): FitMode {
  return piece.fit ?? DEFAULT_FIT;
}

export function coverScale(piece: Size, frame: Size): number {
  return Math.max(frame.width / piece.width, frame.height / piece.height);
}

export function cropSize(piece: Size, frame: Size): Size {
  const scale = coverScale(piece, frame);
  return { width: frame.width / scale, height: frame.height / scale };
}

export function shownSize(piece: Size, frame: Size, fit: FitMode): Size {
  return fit === 'fill' ? cropSize(piece, frame) : piece;
}

export function coverRect(box: Size, frame: Size): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const scale = coverScale(box, frame);
  const width = box.width * scale;
  const height = box.height * scale;
  return { x: (frame.width - width) * HALF, y: (frame.height - height) * HALF, width, height };
}

export function eased(share: number): number {
  const p = Math.min(1, Math.max(0, share));
  return EASE_SQUARE * p * p - EASE_CUBE * p * p * p;
}

export function zoomAt(zoom: SlowZoom, share: number): number {
  const grown = (SLOW_ZOOM_MOST - 1) * eased(share);
  return zoom.direction === 'in' ? 1 + grown : SLOW_ZOOM_MOST - grown;
}

function panShare(share: number, scale: number, forward: boolean): number {
  const travel = forward ? eased(share) : 1 - eased(share);
  const windowCentre = (1 - 1 / scale) * travel + 1 / (2 * scale);
  return (HALF - windowCentre) * scale;
}

const PAN_AXES: Readonly<Record<PanDirection, { readonly across: boolean; readonly forward: boolean } | null>> = {
  none: null,
  left: { across: true, forward: false },
  right: { across: true, forward: true },
  up: { across: false, forward: false },
  down: { across: false, forward: true },
};

export function zoomedPlacement(placement: Placement, zoom: SlowZoom | undefined, shown: Size, frame: Size, localMs: number, pieceMs: number): Placement {
  if (!zoom || pieceMs <= 0) return placement;
  const share = localMs / pieceMs;
  const scale = zoomAt(zoom, share);
  const axis = PAN_AXES[zoom.pan];
  const result = { ...placement, scalePercent: placement.scalePercent * scale };
  if (!axis) return result;
  const fitted = (containScale(shown, frame) * placement.scalePercent) / FITTED_SCALE_PERCENT;
  const length = (axis.across ? shown.width : shown.height) * fitted;
  const offset = (panShare(share, scale, axis.forward) * length) / frameShortSide(frame);
  return axis.across ? { ...result, x: placement.x + offset } : { ...result, y: placement.y + offset };
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function readZoom(saved: unknown): SlowZoom | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const { direction, pan } = saved as Record<string, unknown>;
  if (!isOneOf(ZOOM_DIRECTIONS, direction)) return undefined;
  return { direction, pan: isOneOf(PAN_DIRECTIONS, pan) ? pan : 'none' };
}

export function withFraming<T extends object>(piece: T, framing: PieceFraming): T {
  const { fit: _fit, slowZoom: _zoom, reversed: _reversed, ...rest } = piece as T & PieceFraming;
  const fit = framing.fit && framing.fit !== DEFAULT_FIT ? framing.fit : undefined;
  return { ...rest, ...(fit ? { fit } : {}), ...(framing.slowZoom ? { slowZoom: framing.slowZoom } : {}), ...(framing.reversed ? { reversed: true } : {}) } as T;
}

export function restoredFraming<T extends object>(piece: T): T {
  const saved = piece as Record<string, unknown>;
  if (!('fit' in saved) && !('slowZoom' in saved) && !('reversed' in saved)) return piece;
  return withFraming(piece, { fit: isOneOf(FIT_MODES, saved.fit) ? saved.fit : undefined, slowZoom: readZoom(saved.slowZoom), reversed: saved.reversed === true });
}
