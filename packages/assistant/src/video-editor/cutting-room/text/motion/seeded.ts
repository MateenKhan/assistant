const MIX_A = 0x9e3779b1;
const MIX_B = 0x85ebca6b;
const MIX_C = 0xc2b2ae35;
const SHIFT_HIGH = 16;
const SHIFT_MID = 13;
const UINT_RANGE = 4294967296;

export const RANDOM_STEP_MS = 1000 / 30;

export function seeded(index: number, step: number, salt: number): number {
  let hash = Math.imul(index + 1, MIX_A) ^ Math.imul(step + 1, MIX_B) ^ Math.imul(salt + 1, MIX_C);
  hash ^= hash >>> SHIFT_HIGH;
  hash = Math.imul(hash, MIX_B);
  hash ^= hash >>> SHIFT_MID;
  hash = Math.imul(hash, MIX_C);
  hash ^= hash >>> SHIFT_HIGH;
  return (hash >>> 0) / UINT_RANGE;
}

export function randomStep(localMs: number): number {
  return Math.floor(Math.max(0, localMs) / RANDOM_STEP_MS);
}
