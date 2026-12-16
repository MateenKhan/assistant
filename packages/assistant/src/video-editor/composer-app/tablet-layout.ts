import { useSyncExternalStore } from 'react';

const TABLET_QUERY = '(pointer: coarse) and (min-width: 700px) and (min-height: 700px)';

function tabletMedia(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(TABLET_QUERY) : null;
}

function listenTablet(listener: () => void): () => void {
  const media = tabletMedia();
  media?.addEventListener('change', listener);
  return () => media?.removeEventListener('change', listener);
}

export function useTabletLayout(): boolean {
  return useSyncExternalStore(listenTablet, () => tabletMedia()?.matches ?? false);
}
