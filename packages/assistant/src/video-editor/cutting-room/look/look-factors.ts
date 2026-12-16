import { clampLook, LOOK_SLIDER_MAX, type Look } from './look';

export const UNCHANGED_FACTOR = 1;
export const WARMTH_GAIN_AT_FULL_SLIDER = 0.2;

export type LookFactors = {
  readonly brightness: number;
  readonly contrast: number;
  readonly saturation: number;
  readonly redGain: number;
  readonly blueGain: number;
};

function sliderToFactor(value: number): number {
  return UNCHANGED_FACTOR + value / LOOK_SLIDER_MAX;
}

export function lookFactors(look: Look): LookFactors {
  const safe = clampLook(look);
  const warmthShift = (WARMTH_GAIN_AT_FULL_SLIDER * safe.warmth) / LOOK_SLIDER_MAX;
  return {
    brightness: sliderToFactor(safe.brightness),
    contrast: sliderToFactor(safe.contrast),
    saturation: sliderToFactor(safe.saturation),
    redGain: UNCHANGED_FACTOR + warmthShift,
    blueGain: UNCHANGED_FACTOR - warmthShift,
  };
}
