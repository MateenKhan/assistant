import { create } from 'zustand';
import type { Transition } from '../legacy/cutting-room/model/transition-types';
import { DEFAULT_TRANSITION_MS, NO_TRANSITION } from '../legacy/cutting-room/transitions/transition-table';

export const ANIMATE_CAMERA_PIECE_ID = 'animate-camera';

type TransitionsState = { readonly joins: readonly Transition[] };

export const useAnimateTransitions = create<TransitionsState>(() => ({
  joins: [],
}));

export function joinOf(joins: readonly Transition[], fromId: string, toId: string): Transition {
  return (
    joins.find((join) => join.fromId === fromId && join.toId === toId) ?? {
      fromId,
      toId,
      kind: NO_TRANSITION,
      lengthMs: DEFAULT_TRANSITION_MS,
    }
  );
}

export function setJoin(next: Transition): void {
  useAnimateTransitions.setState((state) => ({
    joins: [...state.joins.filter((join) => join.fromId !== next.fromId || join.toId !== next.toId), next],
  }));
}

export function liveJoins(order: readonly string[], joins: readonly Transition[]): Transition[] {
  const live: Transition[] = [];
  for (let index = 1; index < order.length; index += 1) {
    const join = joinOf(joins, order[index - 1], order[index]);
    if (join.kind !== NO_TRANSITION) live.push(join);
  }
  return live;
}
