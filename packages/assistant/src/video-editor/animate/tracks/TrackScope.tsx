import { createContext, type ReactNode, useCallback, useContext } from 'react';
import { type TrackKind, trackOfClip, useTracks } from './track-store';

export type TrackScopeValue = {
  readonly kind: TrackKind;
  readonly trackId: string;
  readonly index: number;
};

const TrackScopeContext = createContext<TrackScopeValue | null>(null);

export function TrackScope({ scope, children }: Readonly<{ scope: TrackScopeValue; children: ReactNode }>): JSX.Element {
  return <TrackScopeContext.Provider value={scope}>{children}</TrackScopeContext.Provider>;
}

export function useTrackScope(): TrackScopeValue | null {
  return useContext(TrackScopeContext);
}

export function useInTrack(homeKind: TrackKind): (clipId: string) => boolean {
  const scope = useContext(TrackScopeContext);
  const state = useTracks();
  return useCallback(
    (clipId: string) => scope === null || trackOfClip(state, homeKind, clipId) === scope.trackId,
    [scope, state, homeKind],
  );
}
