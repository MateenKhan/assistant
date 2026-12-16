import type { ComposerTrack } from './composer-model';
import { addTrack, freshId, removeTrack } from './composer-store';
import { patchComposerUi, useComposerUi } from './composer-ui';

export function hasSelectedTrack(): boolean {
  return useComposerUi.getState().selectedTrackId !== null;
}

export function clearSelectedTrack(): void {
  patchComposerUi({ selectedTrackId: null });
}

export function removeSelectedTrack(): void {
  const id = useComposerUi.getState().selectedTrackId;
  if (id === null) return;
  removeTrack(id);
  clearSelectedTrack();
}

export function removeTrackAndPick(id: string): void {
  removeTrack(id);
  if (useComposerUi.getState().selectedTrackId === id) clearSelectedTrack();
}

export function pasteTrackAt(track: ComposerTrack, atMs: number): string {
  const id = freshId('track');
  addTrack({ ...structuredClone(track), id, startMs: Math.max(0, atMs) });
  patchComposerUi({ selectedTrackId: id });
  return id;
}
