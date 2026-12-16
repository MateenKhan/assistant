import { FITTED_SCALE_PERCENT, HALF_TURN_DEGREES, type Placement } from './placement';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface CanvasMatrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

export const RADIANS_PER_DEGREE = Math.PI / HALF_TURN_DEGREES;

export function containScale(piece: Size, frame: Size): number {
  return Math.min(frame.width / piece.width, frame.height / piece.height);
}

export function frameShortSide(frame: Size): number {
  return Math.min(frame.width, frame.height);
}

export function placedCentre(placement: Placement, frame: Size): Point {
  const unit = frameShortSide(frame);
  return { x: frame.width / 2 + placement.x * unit, y: frame.height / 2 + placement.y * unit };
}

export function placementMatrix(placement: Placement, piece: Size, frame: Size): CanvasMatrix {
  const scale = (containScale(piece, frame) * placement.scalePercent) / FITTED_SCALE_PERCENT;
  const angle = placement.rotationDegrees * RADIANS_PER_DEGREE;
  const a = scale * Math.cos(angle);
  const b = scale * Math.sin(angle);
  const c = -b;
  const d = a;
  const centre = placedCentre(placement, frame);
  const halfWidth = piece.width / 2;
  const halfHeight = piece.height / 2;
  return { a, b, c, d, e: centre.x - a * halfWidth - c * halfHeight, f: centre.y - b * halfWidth - d * halfHeight };
}

export function applyMatrix(matrix: CanvasMatrix, point: Point): Point {
  return { x: matrix.a * point.x + matrix.c * point.y + matrix.e, y: matrix.b * point.x + matrix.d * point.y + matrix.f };
}

export function placedCorners(placement: Placement, piece: Size, frame: Size): readonly [Point, Point, Point, Point] {
  const matrix = placementMatrix(placement, piece, frame);
  return [
    applyMatrix(matrix, { x: 0, y: 0 }),
    applyMatrix(matrix, { x: piece.width, y: 0 }),
    applyMatrix(matrix, { x: piece.width, y: piece.height }),
    applyMatrix(matrix, { x: 0, y: piece.height }),
  ];
}

export function placedHalfExtent(scalePercent: number, rotationDegrees: number, piece: Size, frame: Size, across: boolean): number {
  const scale = (containScale(piece, frame) * scalePercent) / FITTED_SCALE_PERCENT;
  const angle = rotationDegrees * RADIANS_PER_DEGREE;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const extent = across ? cos * piece.width + sin * piece.height : sin * piece.width + cos * piece.height;
  return (scale * extent) / 2;
}

export function placedBox(placement: Placement, piece: Size, frame: Size): Box {
  const halfX = placedHalfExtent(placement.scalePercent, placement.rotationDegrees, piece, frame, true);
  const halfY = placedHalfExtent(placement.scalePercent, placement.rotationDegrees, piece, frame, false);
  const unit = frameShortSide(frame);
  const centreX = frame.width / 2 + placement.x * unit;
  const centreY = frame.height / 2 + placement.y * unit;
  return { minX: centreX - halfX, minY: centreY - halfY, maxX: centreX + halfX, maxY: centreY + halfY };
}
