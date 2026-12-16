import type { ComposerTrack } from './composer-model';
import { splitTrack, useComposer } from './composer-store';
import { patchComposerUi, useComposerUi } from './composer-ui';

function inside(track: ComposerTrack | undefined, atMs: number): boolean {
  return track !== undefined && atMs > track.startMs && atMs < track.startMs + track.lengthMs;
}

function selected(): ComposerTrack | undefined {
  const id = useComposerUi.getState().selectedTrackId;
  return useComposer.getState().tracks.find((track) => track.id === id);
}

export function splitSelectedAt(atMs: number): boolean {
  const track = selected();
  if (!track || !inside(track, atMs)) return false;
  const second = splitTrack(track.id, atMs);
  if (second) patchComposerUi({ selectedTrackId: second });
  return second !== null;
}

export function useSelectedSplitReady(atMs: number): boolean {
  const id = useComposerUi((state) => state.selectedTrackId);
  const track = useComposer((state) => state.tracks.find((one) => one.id === id));
  return inside(track, atMs);
}
