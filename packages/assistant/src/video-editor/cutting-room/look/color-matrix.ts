export type ColorMatrix = readonly number[];

export const MATRIX_ROWS = 4;
export const MATRIX_COLUMNS = 5;
export const CONSTANT_COLUMN = 4;
const AFFINE_SIZE = MATRIX_COLUMNS;

export const IDENTITY_MATRIX: ColorMatrix = Object.freeze([
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
]);

function entry(matrix: ColorMatrix, row: number, column: number): number {
  if (row === MATRIX_ROWS) return column === CONSTANT_COLUMN ? 1 : 0;
  return matrix[row * MATRIX_COLUMNS + column];
}

export function composeAfter(later: ColorMatrix, earlier: ColorMatrix): ColorMatrix {
  const result: number[] = [];
  for (let row = 0; row < MATRIX_ROWS; row += 1) {
    for (let column = 0; column < MATRIX_COLUMNS; column += 1) {
      let sum = 0;
      for (let k = 0; k < AFFINE_SIZE; k += 1) sum += entry(later, row, k) * entry(earlier, k, column);
      result.push(sum);
    }
  }
  return result;
}

export function isIdentityMatrix(matrix: ColorMatrix): boolean {
  return matrix.every((value, index) => value === IDENTITY_MATRIX[index]);
}
