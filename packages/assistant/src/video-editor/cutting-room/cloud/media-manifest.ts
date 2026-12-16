import type { Edit } from '../model/timeline';

export type MediaKind = 'video' | 'photo';

export type MediaEntry = { readonly takeId: string; readonly name: string; readonly kind: MediaKind; readonly durationMs: number };

export const SAME_LENGTH_WITHIN_MS = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function usedTakeIds(edit: Edit): string[] {
  const used = new Set<string>();
  for (const clip of edit.clips) if (clip.kind !== 'title' && clip.kind !== 'camera') used.add(clip.takeId);
  for (const track of edit.videoLayers) for (const item of track.items) if (item.kind !== 'title' && item.kind !== 'camera') used.add(item.takeId);
  return [...used];
}

export function mediaOf(edit: Edit, takes: readonly { readonly id: string; readonly name: string; readonly kind: MediaKind; readonly durationMs: number }[], before: readonly MediaEntry[]): MediaEntry[] {
  const takeById = new Map(takes.map((take) => [take.id, take]));
  const beforeById = new Map(before.map((entry) => [entry.takeId, entry]));
  return usedTakeIds(edit).flatMap((takeId) => {
    const take = takeById.get(takeId);
    if (take) return [{ takeId, name: take.name, kind: take.kind, durationMs: take.durationMs }];
    const kept = beforeById.get(takeId);
    return kept ? [kept] : [];
  });
}

export function readMedia(saved: unknown): MediaEntry[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((each) => {
    if (!isRecord(each) || typeof each.takeId !== 'string' || typeof each.name !== 'string') return [];
    if (each.kind !== 'video' && each.kind !== 'photo') return [];
    const durationMs = typeof each.durationMs === 'number' && Number.isFinite(each.durationMs) ? Math.max(0, each.durationMs) : 0;
    return [{ takeId: each.takeId, name: each.name, kind: each.kind, durationMs }];
  });
}

export function missingMedia(media: readonly MediaEntry[], presentIds: ReadonlySet<string>): MediaEntry[] {
  return media.filter((entry) => !presentIds.has(entry.takeId));
}

export function sameMedia(entry: MediaEntry, name: string, kind: MediaKind, durationMs: number): boolean {
  if (entry.name !== name || entry.kind !== kind) return false;
  return kind === 'photo' || Math.abs(entry.durationMs - durationMs) <= SAME_LENGTH_WITHIN_MS;
}

export function restoredTakeId(missing: readonly MediaEntry[], name: string, kind: MediaKind, durationMs: number): string | null {
  return missing.find((entry) => sameMedia(entry, name, kind, durationMs))?.takeId ?? null;
}
