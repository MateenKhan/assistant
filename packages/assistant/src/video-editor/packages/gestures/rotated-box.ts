import type { Point } from './gesture-types';

export interface RotatedBox {
  readonly centreX: number;
  readonly centreY: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
}

export function pointInBoxFrame(point: Point, box: RotatedBox): Point {
  const dx = point.x - box.centreX;
  const dy = point.y - box.centreY;
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  return { x: cos * dx + sin * dy, y: -sin * dx + cos * dy };
}

export function pointInRotatedBox(point: Point, box: RotatedBox): boolean {
  const local = pointInBoxFrame(point, box);
  return Math.abs(local.x) <= box.width / 2 && Math.abs(local.y) <= box.height / 2;
}

export function rotatedBoxPoint(box: RotatedBox, alongWidth: number, alongHeight: number): Point {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  return { x: box.centreX + cos * alongWidth - sin * alongHeight, y: box.centreY + sin * alongWidth + cos * alongHeight };
}
