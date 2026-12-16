import { containScale, type Size } from '../placement/placement-geometry';

export type PixelBox = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

export function fullFrameBox(frame: Size): PixelBox {
  return { x: 0, y: 0, width: frame.width, height: frame.height };
}

export function fittedBox(piece: Size | undefined, frame: Size): PixelBox {
  if (!piece || piece.width <= 0 || piece.height <= 0) return fullFrameBox(frame);
  const scale = containScale(piece, frame);
  const width = Math.min(frame.width, Math.round(piece.width * scale));
  const height = Math.min(frame.height, Math.round(piece.height * scale));
  return { x: Math.floor((frame.width - width) / 2), y: Math.floor((frame.height - height) / 2), width, height };
}
