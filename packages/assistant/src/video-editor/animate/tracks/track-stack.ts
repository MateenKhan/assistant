import { rowsOf, type TrackKind, trackOfClip, useTracks } from './track-store';

export function stackedTopFirst<T extends { readonly id: string }>(kind: TrackKind, clips: readonly T[]): readonly T[] {
  const state = useTracks.getState();
  const order = rowsOf(state.order, kind);
  const rank = (clip: T): number => order.indexOf(trackOfClip(state, kind, clip.id));
  return clips
    .map((clip, at) => ({ clip, at, rank: rank(clip) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .map((each) => each.clip);
}

export function useStackedTopFirst<T extends { readonly id: string }>(kind: TrackKind, clips: readonly T[]): readonly T[] {
  useTracks();
  return stackedTopFirst(kind, clips);
}
