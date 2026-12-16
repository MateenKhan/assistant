import { CHANNELS_PER_PIXEL } from '../look/pixels';
import { effectValueByKind, STRENGTH_MAX, type PieceEffect } from './piece-effects';

export function vignetteStrength(effects: readonly PieceEffect[]): number {
  return effectValueByKind(effects, 'vignette');
}

export const VIGNETTE_CLEAR_RADIUS_SHARE = 0.35;
export const VIGNETTE_CORNER_DARKENING_AT_FULL = 0.75;
export const NO_DARKENING = 1;
const CORNER_DISTANCE_SQUARED = 2;
const HALF_PIXEL = 0.5;
const FRAME_SPAN_TO_UNIT = 2;
const SMOOTHSTEP_SQUARE_WEIGHT = 3;
const SMOOTHSTEP_CUBE_WEIGHT = 2;

function darkeningAmount(strength: number): number {
  return (VIGNETTE_CORNER_DARKENING_AT_FULL * Math.min(STRENGTH_MAX, Math.max(0, strength))) / STRENGTH_MAX;
}

function edgeWeight(radiusShare: number): number {
  if (radiusShare <= VIGNETTE_CLEAR_RADIUS_SHARE) return 0;
  const ramp = Math.min(1, (radiusShare - VIGNETTE_CLEAR_RADIUS_SHARE) / (1 - VIGNETTE_CLEAR_RADIUS_SHARE));
  return ramp * ramp * (SMOOTHSTEP_SQUARE_WEIGHT - SMOOTHSTEP_CUBE_WEIGHT * ramp);
}

export function vignetteDarkeningAtRadius(radiusShare: number, strength: number): number {
  const amount = darkeningAmount(strength);
  const weight = edgeWeight(radiusShare);
  if (amount === 0 || weight === 0) return NO_DARKENING;
  return NO_DARKENING - amount * weight;
}

export function radiusShare(xShare: number, yShare: number): number {
  const across = FRAME_SPAN_TO_UNIT * xShare - 1;
  const down = FRAME_SPAN_TO_UNIT * yShare - 1;
  return Math.sqrt((across * across + down * down) / CORNER_DISTANCE_SQUARED);
}

export function vignetteFactor(xShare: number, yShare: number, strength: number): number {
  return vignetteDarkeningAtRadius(radiusShare(xShare, yShare), strength);
}

type WeightTable = { width: number; height: number; weights: Float32Array };

const weightTable: WeightTable = { width: 0, height: 0, weights: new Float32Array(0) };

function weightsFor(width: number, height: number): Float32Array {
  if (weightTable.width === width && weightTable.height === height) return weightTable.weights;
  const weights = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const yShare = (y + HALF_PIXEL) / height;
    for (let x = 0; x < width; x += 1) weights[y * width + x] = edgeWeight(radiusShare((x + HALF_PIXEL) / width, yShare));
  }
  weightTable.width = width;
  weightTable.height = height;
  weightTable.weights = weights;
  return weights;
}

export function applyVignetteToPixels(pixels: Uint8ClampedArray, width: number, height: number, strength: number): void {
  const amount = darkeningAmount(strength);
  if (amount === 0 || width <= 0 || height <= 0) return;
  const weights = weightsFor(width, height);
  const count = width * height;
  for (let pixel = 0, index = 0; pixel < count; pixel += 1, index += CHANNELS_PER_PIXEL) {
    const weight = weights[pixel];
    if (weight === 0) continue;
    const factor = NO_DARKENING - amount * weight;
    pixels[index] *= factor;
    pixels[index + 1] *= factor;
    pixels[index + 2] *= factor;
  }
}
