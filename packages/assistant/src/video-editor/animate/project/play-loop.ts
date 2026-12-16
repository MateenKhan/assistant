import { useEffect } from 'react';
import { create } from 'zustand';
import { useAnimate } from '../animate-store';

export const useAnimateLoop = create<{ readonly loop: boolean }>(() => ({ loop: false }));

export function toggleLoop(): void {
  useAnimateLoop.setState((state) => ({ loop: !state.loop }));
}

export function useLoopPlayback(): void {
  useEffect(
    () =>
      useAnimate.subscribe((state, previous) => {
        const ended = previous.playing && !state.playing && state.lengthMs > 0 && state.playMs >= state.lengthMs;
        if (ended && useAnimateLoop.getState().loop) useAnimate.setState({ playMs: 0, playing: true });
      }),
    [],
  );
}
