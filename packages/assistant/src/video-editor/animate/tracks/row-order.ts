import type { RowDragHost } from '../../packages/timeline';
import { moveRow, orderedRows, rowsOf, trackKinds, useTracks } from './track-store';

type Tracks = ReturnType<typeof useTracks.getState>;

const ROWS_BELOW_TRACKS: readonly string[] = ['loops'];
const FIRST_ROW_ORDER = 1;

let placed: { readonly state: Tracks; readonly at: ReadonlyMap<string, number> } | null = null;

export function naturalRows(state: Tracks): string[] {
  return [...trackKinds().flatMap((kind) => rowsOf(state.order, kind)), ...ROWS_BELOW_TRACKS];
}

function rowOrders(state: Tracks): ReadonlyMap<string, number> {
  if (placed?.state !== state) {
    const keys = orderedRows(naturalRows(state), state.rows);
    placed = { state, at: new Map(keys.map((key, index) => [key, index + FIRST_ROW_ORDER])) };
  }
  return placed.at;
}

export function useRowOrder(key: string): number {
  return useTracks((state) => rowOrders(state).get(key) ?? FIRST_ROW_ORDER);
}

export const ANIMATE_ROW_DRAG: RowDragHost = {
  move: (key, beforeKey) => moveRow(naturalRows(useTracks.getState()), key, beforeKey),
};
