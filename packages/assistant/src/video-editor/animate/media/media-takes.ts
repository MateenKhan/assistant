import { type MediaEntry, sameMedia } from '../../cutting-room/cloud/media-manifest';
import { probePhoto, videoFacts } from '../../cutting-room/storage/probe-take';
import type { TakeKind } from '../../cutting-room/storage/take-store';
import { addTake, deleteTake, loadTakes, newTakeId, type Take, useTakes } from '../../cutting-room/storage/takes';

const keeping = new Set<Promise<string | null>>();

export function keepMedia(blob: Blob, name: string, kind: TakeKind, wantedId?: string): Promise<string | null> {
  const keep = keepNow(blob, name, kind, wantedId);
  keeping.add(keep);
  void keep.finally(() => keeping.delete(keep));
  return keep;
}

export async function keepsSettled(): Promise<boolean> {
  const waiting = [...keeping];
  await Promise.allSettled(waiting);
  return waiting.length > 0;
}

async function keepNow(blob: Blob, name: string, kind: TakeKind, wantedId?: string): Promise<string | null> {
  try {
    const bytes = await blob.arrayBuffer();
    const kept = new Blob([bytes], { type: blob.type });
    const facts = kind === 'video' ? await videoFacts(bytes, kept, undefined) : await probePhoto(kept);
    const id = wantedId ?? newTakeId();
    const failure = await addTake({ id, name, kind, at: Date.now(), blob: kept, ...facts }, bytes);
    return failure ? null : id;
  } catch {
    return null;
  }
}

export async function keptTakes(): Promise<readonly Take[]> {
  await loadTakes().catch(() => undefined);
  return useTakes.getState().takes;
}

export function takeFor(entry: MediaEntry, takes: readonly Take[]): Take | null {
  const exact = takes.find((take) => take.id === entry.takeId);
  if (exact) return exact;
  return takes.find((take) => sameMedia(entry, take.name, take.kind, take.durationMs)) ?? null;
}

export function forgetTakeIfUnused(takeId: string | undefined, stillUsed: boolean): void {
  if (!takeId || stillUsed) return;
  void deleteTake(takeId).catch(() => undefined);
}
