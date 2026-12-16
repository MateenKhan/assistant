import { clampLook, NEUTRAL_LOOK, type Look } from './look';

export type SavedLook = readonly [brightness: number, contrast: number, saturation: number, warmth: number];

const SAVED_LOOK_LENGTH = 4;

export function saveLook(look: Look): SavedLook {
  const safe = clampLook(look);
  return [safe.brightness, safe.contrast, safe.saturation, safe.warmth];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function readSavedLook(saved: unknown): Look {
  if (!Array.isArray(saved) || saved.length !== SAVED_LOOK_LENGTH || !saved.every(isFiniteNumber)) {
    return { ...NEUTRAL_LOOK };
  }
  const [brightness, contrast, saturation, warmth] = saved;
  return clampLook({ brightness, contrast, saturation, warmth });
}
