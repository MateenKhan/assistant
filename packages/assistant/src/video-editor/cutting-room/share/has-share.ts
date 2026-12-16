import { useSyncExternalStore } from 'react';
import { installedHost, onEditorHost } from '../host/current';

export function hasShare(): boolean {
  return installedHost()?.share !== undefined;
}

function watchHost(changed: () => void): () => void {
  return onEditorHost(() => changed());
}

export function useHasShare(): boolean {
  return useSyncExternalStore(watchHost, hasShare, hasShare);
}
