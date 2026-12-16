export type ClampNoteState = {
  readonly note: string | null;
  readonly committed: number;
  readonly awaiting: number | null;
};

export type ClampNoteEvent =
  | { readonly kind: 'push'; readonly committed: number }
  | { readonly kind: 'commit'; readonly committed: number; readonly refusal: string | null }
  | { readonly kind: 'model'; readonly value: number; readonly settled?: string | null };

export function clampNoteInitial(value: number): ClampNoteState {
  return { note: null, committed: value, awaiting: null };
}

export function refusalIsVisible(asked: number, kept: number, decimals: number): boolean {
  if (!Number.isFinite(asked) || !Number.isFinite(kept)) return true;
  const places = Math.max(0, Math.min(20, Math.round(decimals)));
  return asked.toFixed(places) !== kept.toFixed(places);
}

export function clampNoteNext(state: ClampNoteState, event: ClampNoteEvent): ClampNoteState {
  if (event.kind === 'push') {
    return { ...state, committed: event.committed };
  }

  if (event.kind === 'commit') {
    return {
      note: event.refusal,
      committed: event.committed,
      awaiting: event.refusal === null ? null : event.committed,
    };
  }

  if (event.value === state.committed) return state;

  const answersOurClamp = state.awaiting !== null && state.awaiting === state.committed;
  if (!answersOurClamp) {
    return { note: null, committed: event.value, awaiting: null };
  }

  const settled = event.settled ?? null;
  return {
    note: state.note === null || settled === null ? state.note : `${state.note} ${settled}`,
    committed: event.value,
    awaiting: null,
  };
}
