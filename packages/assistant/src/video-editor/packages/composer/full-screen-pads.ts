import { useEffect, useId, useSyncExternalStore } from 'react';
import { patchComposerUi, useComposerUi } from './composer-ui';

const LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 699px)';

const owners: string[] = [];
const ownerListeners = new Set<() => void>();

function claim(id: string): () => void {
  owners.push(id);
  for (const listener of ownerListeners) listener();
  return () => {
    owners.splice(owners.indexOf(id), 1);
    for (const listener of ownerListeners) listener();
  };
}

function listenOwners(listener: () => void): () => void {
  ownerListeners.add(listener);
  return () => ownerListeners.delete(listener);
}

function landscapeNow(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(LANDSCAPE_QUERY).matches;
}

function enterWhenLandscape(): void {
  if (landscapeNow() && useComposerUi.getState().shown) patchComposerUi({ fullScreen: true });
}

function watchTriggers(): () => void {
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(LANDSCAPE_QUERY) : null;
  const onTurn = (): void => {
    if (media?.matches) enterWhenLandscape();
    else if (useComposerUi.getState().phase === 'idle') patchComposerUi({ fullScreen: false });
  };
  const stopStore = useComposerUi.subscribe((state, before) => {
    if (state.phase !== 'idle' && before.phase === 'idle' && !state.fullScreen) patchComposerUi({ fullScreen: true });
    else if (state.shown && !before.shown) enterWhenLandscape();
  });
  media?.addEventListener('change', onTurn);
  enterWhenLandscape();
  return () => {
    stopStore();
    media?.removeEventListener('change', onTurn);
    patchComposerUi({ fullScreen: false });
  };
}

export function useFullScreenOwner(phone: boolean): boolean {
  const id = useId();
  useEffect(() => (phone ? claim(id) : undefined), [phone, id]);
  const owner = useSyncExternalStore(listenOwners, () => owners[0] === id);
  useEffect(() => (owner ? watchTriggers() : undefined), [owner]);
  return owner;
}

export async function leaveFullScreen(): Promise<void> {
  if (useComposerUi.getState().phase !== 'idle') (await import('./composer-engine')).toggleRecording();
  patchComposerUi({ fullScreen: false });
}

export function toggleClusterFold(): void {
  patchComposerUi({ fullScreenFolded: !useComposerUi.getState().fullScreenFolded });
}
