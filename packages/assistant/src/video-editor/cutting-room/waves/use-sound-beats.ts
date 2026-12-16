import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { Rhythm } from '../beats/hyperframes/rhythm';
import type { SoundSource } from '../lanes/window-math';
import { requestBeats, subscribeWave, waveRhythm } from './wave-cache';
import { soundKey } from './wave-sources';

const NO_KEY = '';
const NOTHING = (): (() => void) => () => undefined;

export function useSoundBeats(source: SoundSource | null): Rhythm | null {
  const from = source?.from;
  const id = source?.id;
  const key = from && id ? soundKey({ from, id }) : NO_KEY;
  useEffect(() => {
    if (from && id) requestBeats({ from, id });
  }, [from, id]);
  const subscribe = useCallback((listener: () => void) => (key === NO_KEY ? NOTHING() : subscribeWave(key, listener)), [key]);
  const read = useCallback(() => (key === NO_KEY ? null : waveRhythm(key)), [key]);
  return useSyncExternalStore(subscribe, read, read);
}
