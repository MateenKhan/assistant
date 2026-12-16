import type { Placement, Size } from './host-port';
import type { ScreenPlacement } from './text-gesture-port';

export const FITTED_PERCENT = 100;
const HALF_TURN_DEGREES = 180;
const FULL_TURN_DEGREES = 360;
const DEGREES_PER_RADIAN = HALF_TURN_DEGREES / Math.PI;

export type TextBox = {
  readonly centreX: number;
  readonly centreY: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
};

export type FrameOrigin = { readonly left: number; readonly top: number };

function shortSide(frame: Size): number {
  return Math.min(frame.width, frame.height);
}

function normalisedDegrees(degrees: number): number {
  const turned = degrees % FULL_TURN_DEGREES;
  if (turned > HALF_TURN_DEGREES) return turned - FULL_TURN_DEGREES;
  if (turned <= -HALF_TURN_DEGREES) return turned + FULL_TURN_DEGREES;
  return turned;
}

export function textBoxOf(placement: Placement, piece: Size, frame: Size): TextBox {
  const fitted = Math.min(frame.width / piece.width, frame.height / piece.height);
  const scale = (fitted * placement.scalePercent) / FITTED_PERCENT;
  const unit = shortSide(frame);
  return {
    centreX: frame.width / 2 + placement.x * unit,
    centreY: frame.height / 2 + placement.y * unit,
    width: piece.width * scale,
    height: piece.height * scale,
    rotation: placement.rotationDegrees / DEGREES_PER_RADIAN,
  };
}

export function screenPlacementOf(placement: Placement, frame: Size, origin: FrameOrigin): ScreenPlacement {
  const unit = shortSide(frame);
  return {
    x: origin.left + frame.width / 2 + placement.x * unit,
    y: origin.top + frame.height / 2 + placement.y * unit,
    scale: placement.scalePercent / FITTED_PERCENT,
    rotation: placement.rotationDegrees / DEGREES_PER_RADIAN,
  };
}

export function textPlacementOf(screen: ScreenPlacement, frame: Size, origin: FrameOrigin): Placement {
  const unit = shortSide(frame);
  return {
    x: (screen.x - origin.left - frame.width / 2) / unit,
    y: (screen.y - origin.top - frame.height / 2) / unit,
    scalePercent: screen.scale * FITTED_PERCENT,
    rotationDegrees: normalisedDegrees(screen.rotation * DEGREES_PER_RADIAN),
  };
}
