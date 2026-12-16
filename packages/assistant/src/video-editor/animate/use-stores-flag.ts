import { useCallback, useSyncExternalStore } from 'react';

export type FlagSource = {
  readonly subscribe: (listener: () => void) => () => void;
};

export function useStoresFlag(sources: readonly FlagSource[], read: () => boolean): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = sources.map((source) => source.subscribe(listener));
      return () => {
        for (const stop of stops) stop();
      };
    },
    [sources],
  );
  return useSyncExternalStore(subscribe, read, read);
}
