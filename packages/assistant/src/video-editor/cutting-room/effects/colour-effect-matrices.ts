import { IDENTITY_MATRIX, type ColorMatrix } from '../look/color-matrix';
import { saturationMatrix } from '../look/look-matrix';

export const FULLY_GREY_SATURATION = 0;

export const BLACK_AND_WHITE_FULL_MATRIX: ColorMatrix = Object.freeze(saturationMatrix(FULLY_GREY_SATURATION));

export const SEPIA_FULL_MATRIX: ColorMatrix = Object.freeze([
  0.393, 0.769, 0.189, 0, 0,
  0.349, 0.686, 0.168, 0, 0,
  0.272, 0.534, 0.131, 0, 0,
  0, 0, 0, 1, 0,
]);

export function blendFromIdentity(fullMatrix: ColorMatrix, fraction: number): ColorMatrix {
  if (fraction === 0) return IDENTITY_MATRIX;
  return fullMatrix.map((full, index) => IDENTITY_MATRIX[index] + fraction * (full - IDENTITY_MATRIX[index]));
}
