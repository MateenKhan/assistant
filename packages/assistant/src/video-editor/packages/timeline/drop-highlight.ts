import { create } from 'zustand';

type DropHighlightState = {
  readonly accepts: readonly string[] | null;
};

export const useDropHighlight = create<DropHighlightState>(() => ({
  accepts: null,
}));

export function showDropTargets(accepts: readonly string[] | null): void {
  const now = useDropHighlight.getState().accepts;
  if (now === accepts) return;
  if (now && accepts && now.join() === accepts.join()) return;
  useDropHighlight.setState({ accepts });
}

export function rowDropLook(accepts: readonly string[] | null, kind: string): 'on' | 'off' | undefined {
  if (accepts === null) return undefined;
  return accepts.includes(kind) ? 'on' : 'off';
}

const TRACK_ROW_SELECTOR = '[data-track-kind]';

export type TrackRowHit = {
  readonly kind: string;
  readonly trackId: string;
  readonly last: boolean;
};

export function trackRowAt(clientX: number, clientY: number): TrackRowHit | null {
  const row = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>(TRACK_ROW_SELECTOR);
  const kind = row?.dataset.trackKind;
  if (!row || !kind) return null;
  return {
    kind,
    trackId: row.dataset.trackId ?? kind,
    last: row.dataset.trackLast === 'true',
  };
}

export function lastRowAbove(root: HTMLElement, clientY: number, kinds: readonly string[]): TrackRowHit | null {
  const rows = [...root.querySelectorAll<HTMLElement>(TRACK_ROW_SELECTOR)];
  const bottom = rows.reduce((low, row) => Math.max(low, row.getBoundingClientRect().bottom), Number.NEGATIVE_INFINITY);
  if (clientY < bottom) return null;
  const last = rows.filter((row) => kinds.includes(row.dataset.trackKind ?? '') && row.dataset.trackLast === 'true')[0];
  if (!last?.dataset.trackKind || !last.dataset.trackId) return null;
  return {
    kind: last.dataset.trackKind,
    trackId: last.dataset.trackId,
    last: true,
  };
}
