import type { ImportedAnchor, ImportedEase, ImportedKey, ImportedLook, ImportedMotion } from './import-model';

/** Reads imported motion back from a saved preset, keeping only well-formed parts. */

const ANCHORS: readonly ImportedAnchor[] = ['in', 'out', 'stretch'];
const EASES: readonly ImportedEase[] = ['smooth', 'linear', 'hold'];
/** A preset is a handful of keys; a shake can have a few hundred. */
export const MOST_KEYS = 600;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

const KEY_NUMBERS = ['scalePercent', 'xShare', 'yShare', 'rotationDegrees', 'opacity'] as const;

function readKey(saved: unknown): ImportedKey | null {
  if (!isRecord(saved) || !finite(saved.atMs)) return null;
  const ease = EASES.includes(saved.ease as ImportedEase) ? (saved.ease as ImportedEase) : 'smooth';
  const key: Record<string, number | string> = { atMs: saved.atMs, ease };
  for (const name of KEY_NUMBERS) if (finite(saved[name])) key[name] = saved[name];
  return key as ImportedKey;
}

export function readImportedMotion(saved: unknown): ImportedMotion | undefined {
  if (!isRecord(saved) || !ANCHORS.includes(saved.anchor as ImportedAnchor) || !finite(saved.spanMs) || !Array.isArray(saved.keys))
    return undefined;
  const keys = saved.keys
    .slice(0, MOST_KEYS)
    .map(readKey)
    .filter((key): key is ImportedKey => key !== null);
  return keys.length > 0 ? { anchor: saved.anchor as ImportedAnchor, spanMs: Math.max(0, saved.spanMs), keys } : undefined;
}

export function readImportedLook(saved: unknown): ImportedLook | undefined {
  if (!isRecord(saved)) return undefined;
  const look: Record<string, number> = {};
  for (const name of ['brightness', 'contrast', 'saturation', 'warmth'] as const) if (finite(saved[name])) look[name] = saved[name];
  return Object.keys(look).length > 0 ? (look as ImportedLook) : undefined;
}

/** Where a key lands on a clip of this length, in the clip's own milliseconds. */
export function localMsOf(motion: ImportedMotion, key: ImportedKey, clipMs: number): number {
  if (motion.anchor === 'out') return clipMs - (motion.spanMs - key.atMs);
  if (motion.anchor === 'stretch') return motion.spanMs > 0 ? (key.atMs / motion.spanMs) * clipMs : key.atMs;
  return key.atMs;
}
