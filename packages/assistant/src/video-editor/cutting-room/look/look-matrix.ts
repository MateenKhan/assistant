import { composeAfter, IDENTITY_MATRIX, type ColorMatrix } from './color-matrix';
import { lookFactors, UNCHANGED_FACTOR } from './look-factors';
import type { Look } from './look';

export const LUMA_RED = 0.213;
export const LUMA_GREEN = 0.715;
export const LUMA_BLUE = 0.072;
export const CONTRAST_PIVOT = 0.5;

export function brightnessMatrix(factor: number): ColorMatrix {
  return [
    factor, 0, 0, 0, 0,
    0, factor, 0, 0, 0,
    0, 0, factor, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

export function contrastMatrix(factor: number): ColorMatrix {
  const offset = CONTRAST_PIVOT - CONTRAST_PIVOT * factor;
  return [
    factor, 0, 0, 0, offset,
    0, factor, 0, 0, offset,
    0, 0, factor, 0, offset,
    0, 0, 0, 1, 0,
  ];
}

export function saturationMatrix(factor: number): ColorMatrix {
  const fade = UNCHANGED_FACTOR - factor;
  const red = LUMA_RED * fade;
  const green = LUMA_GREEN * fade;
  const blue = LUMA_BLUE * fade;
  return [
    red + factor, green, blue, 0, 0,
    red, green + factor, blue, 0, 0,
    red, green, blue + factor, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

export function warmthMatrix(redGain: number, blueGain: number): ColorMatrix {
  return [
    redGain, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, blueGain, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

type Stage = { readonly unchanged: boolean; readonly matrix: () => ColorMatrix };

export function lookToColorMatrix(look: Look): ColorMatrix {
  const factors = lookFactors(look);
  const stagesInOrder: readonly Stage[] = [
    { unchanged: factors.brightness === UNCHANGED_FACTOR, matrix: () => brightnessMatrix(factors.brightness) },
    { unchanged: factors.contrast === UNCHANGED_FACTOR, matrix: () => contrastMatrix(factors.contrast) },
    { unchanged: factors.saturation === UNCHANGED_FACTOR, matrix: () => saturationMatrix(factors.saturation) },
    {
      unchanged: factors.redGain === UNCHANGED_FACTOR && factors.blueGain === UNCHANGED_FACTOR,
      matrix: () => warmthMatrix(factors.redGain, factors.blueGain),
    },
  ];
  return stagesInOrder.reduce<ColorMatrix>(
    (sofar, stage) => (stage.unchanged ? sofar : composeAfter(stage.matrix(), sofar)),
    IDENTITY_MATRIX,
  );
}
