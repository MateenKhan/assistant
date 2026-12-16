export function l2Normalise(vector: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < vector.length; i += 1) sum += (vector[i] ?? 0) * (vector[i] ?? 0);
  const length = Math.sqrt(sum);
  if (length === 0) return vector;
  for (let i = 0; i < vector.length; i += 1) vector[i] = (vector[i] ?? 0) / length;
  return vector;
}

export function dotRow(matrix: Float32Array, row: number, dimension: number, query: Float32Array): number {
  const offset = row * dimension;
  let sum = 0;
  for (let i = 0; i < dimension; i += 1) sum += (matrix[offset + i] ?? 0) * (query[i] ?? 0);
  return sum;
}

export function normaliseRows(matrix: Float32Array, dimension: number): Float32Array {
  const rows = dimension === 0 ? 0 : matrix.length / dimension;
  for (let row = 0; row < rows; row += 1) l2Normalise(matrix.subarray(row * dimension, (row + 1) * dimension));
  return matrix;
}

export function vectorsToBytes(matrix: Float32Array): Uint8Array {
  const bytes = new Uint8Array(matrix.length * 4);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < matrix.length; i += 1) view.setFloat32(i * 4, matrix[i] ?? 0, true);
  return bytes;
}

export function bytesToVectors(bytes: Uint8Array): Float32Array {
  if (bytes.byteLength % 4 !== 0) throw new Error(`vector file holds ${bytes.byteLength} bytes, not a whole number of floats`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const matrix = new Float32Array(bytes.byteLength / 4);
  for (let i = 0; i < matrix.length; i += 1) matrix[i] = view.getFloat32(i * 4, true);
  return matrix;
}

export function cosineToUnit(vector: ArrayLike<number>, unit: Float32Array): number {
  let dot = 0;
  let sum = 0;
  for (let i = 0; i < vector.length; i += 1) {
    const value = vector[i] ?? 0;
    dot += value * (unit[i] ?? 0);
    sum += value * value;
  }
  return sum === 0 ? 0 : dot / Math.sqrt(sum);
}
