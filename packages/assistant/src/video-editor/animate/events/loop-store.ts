import { create } from 'zustand';
import type { EventLoop } from './loop-model';

type LoopState = {
  readonly loops: readonly EventLoop[];
  readonly selectedId: string | null;
  readonly openId: string | null;
};

export const useEventLoops = create<LoopState>(() => ({
  loops: [],
  selectedId: null,
  openId: null,
}));

export function replaceLoops(loops: readonly EventLoop[]): void {
  const { selectedId, openId } = useEventLoops.getState();
  const has = (id: string | null): string | null => (id !== null && loops.some((loop) => loop.id === id) ? id : null);
  useEventLoops.setState({
    loops,
    selectedId: has(selectedId),
    openId: has(openId),
  });
}

export function selectLoop(id: string | null): void {
  useEventLoops.setState({ selectedId: id });
}

export function toggleLoopSteps(id: string): void {
  const { openId } = useEventLoops.getState();
  useEventLoops.setState({ openId: openId === id ? null : id, selectedId: id });
}

export function loopById(id: string | null): EventLoop | null {
  return id === null ? null : (useEventLoops.getState().loops.find((loop) => loop.id === id) ?? null);
}
