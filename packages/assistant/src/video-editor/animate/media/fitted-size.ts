import type { FitMode } from '../legacy/cutting-room/plain/framing';
import type { CropShares } from '../video-clips';
import type { BoxSize } from './use-element-size';

export function fittedSize(natural: BoxSize | null, frame: BoxSize, fit: FitMode): BoxSize {
  if (!natural || natural.width <= 0 || natural.height <= 0) return frame;
  const pick = fit === 'fill' ? Math.max : Math.min;
  const scale = pick(frame.width / natural.width, frame.height / natural.height);
  return { width: natural.width * scale, height: natural.height * scale };
}

export function cropClipPath(crop: CropShares | undefined, fitted: BoxSize, frame: BoxSize): string | undefined {
  if (!crop) return undefined;
  const sideX = (frame.width - fitted.width) / 2;
  const sideY = (frame.height - fitted.height) / 2;
  return `inset(${sideY + crop.top * fitted.height}px ${sideX + crop.right * fitted.width}px ${sideY + crop.bottom * fitted.height}px ${sideX + crop.left * fitted.width}px)`;
}
