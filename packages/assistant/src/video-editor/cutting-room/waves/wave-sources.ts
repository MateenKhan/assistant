import type { SoundFrom, SoundSource } from '../lanes/window-math';
import { keptStore } from '../storage/take-store';
import { useTakes } from '../storage/takes';

const BLOB_OF: Readonly<Record<SoundFrom, (id: string) => Promise<Blob | null>>> = {
  take: async (id) => useTakes.getState().takes.find((take) => take.id === id)?.blob ?? null,
  file: async (id) => (await (await keptStore()).file(id))?.blob ?? null,
};

export function soundBlob(source: SoundSource): Promise<Blob | null> {
  return BLOB_OF[source.from](source.id);
}

export function soundKey(source: SoundSource): string {
  return `${source.from}:${source.id}`;
}
