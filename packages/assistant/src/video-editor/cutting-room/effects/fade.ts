import { IDENTITY_MATRIX, MATRIX_COLUMNS, MATRIX_ROWS, type ColorMatrix } from '../look/color-matrix';
import { effectValueByKind, type PieceEffect } from './piece-effects';

export const FULL_BRIGHTNESS = 1;
export const BLACK_BRIGHTNESS = 0;
export const MAX_FADE_SHARE_OF_PIECE = 0.5;
const ALPHA_ROW = MATRIX_ROWS - 1;

export type FadeLengths = { readonly fadeInSeconds: number; readonly fadeOutSeconds: number };

export function fadeLengths(effects: readonly PieceEffect[]): FadeLengths {
  return { fadeInSeconds: effectValueByKind(effects, 'fade-in'), fadeOutSeconds: effectValueByKind(effects, 'fade-out') };
}

function safeSeconds(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function rampUp(elapsedSeconds: number, lengthSeconds: number): number {
  if (lengthSeconds <= 0) return FULL_BRIGHTNESS;
  return Math.min(FULL_BRIGHTNESS, Math.max(BLACK_BRIGHTNESS, elapsedSeconds / lengthSeconds));
}

export function fadeBrightness(timeSeconds: number, pieceSeconds: number, lengths: FadeLengths): number {
  const piece = safeSeconds(pieceSeconds);
  if (piece === 0 || !Number.isFinite(timeSeconds)) return FULL_BRIGHTNESS;
  const longest = piece * MAX_FADE_SHARE_OF_PIECE;
  const fadeIn = Math.min(longest, safeSeconds(lengths.fadeInSeconds));
  const fadeOut = Math.min(longest, safeSeconds(lengths.fadeOutSeconds));
  return Math.min(rampUp(timeSeconds, fadeIn), rampUp(piece - timeSeconds, fadeOut));
}

export function scaleMatrixInto(target: number[], source: ColorMatrix, brightness: number): number[] {
  for (let row = 0; row < MATRIX_ROWS; row += 1) {
    const factor = row === ALPHA_ROW ? FULL_BRIGHTNESS : brightness;
    for (let column = 0; column < MATRIX_COLUMNS; column += 1) {
      const index = row * MATRIX_COLUMNS + column;
      target[index] = source[index] * factor;
    }
  }
  return target;
}

export function createMatrixBuffer(): number[] {
  return [...IDENTITY_MATRIX];
}
