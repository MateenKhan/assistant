import { DRUM_KIT, isDrumSound, type DrumSound } from './drum-kit';
import { hitTimes, isDrumPattern, type BeatGrid, type DrumPattern } from './drum-patterns';

export type DrumHits = { readonly sound: DrumSound; readonly pattern: DrumPattern; readonly level: number; readonly hitsMs: readonly number[] };

export const DEFAULT_DRUM_LEVEL = 0.8;
export const DEFAULT_DRUM_PATTERN: DrumPattern = 'every';
export const DEFAULT_DRUM_SOUND: DrumSound = DRUM_KIT[0].sound;
const LEVEL_MOST = 1;
const LEVEL_LEAST = 0;

const byTime = (one: number, other: number): number => one - other;

export function drumHitsOf(sound: DrumSound, pattern: DrumPattern, level: number, grid: BeatGrid): DrumHits {
  return { sound, pattern, level, hitsMs: hitTimes(pattern, grid).sort(byTime) };
}

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function restoredDrums(saved: unknown): DrumHits | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const value = saved as { readonly sound?: unknown; readonly pattern?: unknown; readonly level?: unknown; readonly hitsMs?: unknown };
  if (!isDrumSound(value.sound) || !isDrumPattern(value.pattern) || typeof value.level !== 'number' || !Number.isFinite(value.level)) return undefined;
  const hitsMs = Array.isArray(value.hitsMs) ? value.hitsMs.filter(isTime).sort(byTime) : [];
  return { sound: value.sound, pattern: value.pattern, level: Math.min(LEVEL_MOST, Math.max(LEVEL_LEAST, value.level)), hitsMs };
}
