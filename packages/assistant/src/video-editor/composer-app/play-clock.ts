import { useEffect } from 'react';
import { patchAnimate, useAnimate } from '../animate/animate-store';
import { playEndMs, watchPlayEnd } from './play-end';

export function usePlayClock(): void {
  const playing = useAnimate((state) => state.playing);
  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now();
    let frame = 0;
    let endMs = playEndMs();
    const stopWatching = watchPlayEnd(() => {
      endMs = playEndMs();
    });
    const tick = (now: number): void => {
      const { playMs, playRate } = useAnimate.getState();
      const next = playMs + (now - last) * playRate;
      last = now;
      if (next >= endMs) {
        patchAnimate({ playMs: endMs, playing: false });
        return;
      }
      patchAnimate({ playMs: next });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      stopWatching();
    };
  }, [playing]);
}
