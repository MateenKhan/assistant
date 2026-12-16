import { isIdentityMatrix, type ColorMatrix } from './color-matrix';
import { isNeutralLook, type Look } from './look';
import { lookToColorMatrix } from './look-matrix';

export const CHANNEL_MAX = 255;
export const CHANNELS_PER_PIXEL = 4;

export function applyColorMatrix(matrix: ColorMatrix, pixels: Uint8ClampedArray): void {
  if (isIdentityMatrix(matrix)) return;
  const [rr, rg, rb, ra, rc, gr, gg, gb, ga, gc, br, bg, bb, ba, bc, ar, ag, ab, aa, ac] = matrix;
  const redOffset = rc * CHANNEL_MAX;
  const greenOffset = gc * CHANNEL_MAX;
  const blueOffset = bc * CHANNEL_MAX;
  const alphaOffset = ac * CHANNEL_MAX;
  const length = pixels.length;
  for (let index = 0; index < length; index += CHANNELS_PER_PIXEL) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const alpha = pixels[index + 3];
    pixels[index] = rr * red + rg * green + rb * blue + ra * alpha + redOffset;
    pixels[index + 1] = gr * red + gg * green + gb * blue + ga * alpha + greenOffset;
    pixels[index + 2] = br * red + bg * green + bb * blue + ba * alpha + blueOffset;
    pixels[index + 3] = ar * red + ag * green + ab * blue + aa * alpha + alphaOffset;
  }
}

export function applyLookToPixels(look: Look, pixels: Uint8ClampedArray): void {
  if (isNeutralLook(look)) return;
  applyColorMatrix(lookToColorMatrix(look), pixels);
}
