import { create } from 'zustand';
import type { Placement } from './host-port';

type LivePlacement = {
  readonly pieceId: string | null;
  readonly placement: Placement | null;
};

export const useLiveTextPlacement = create<LivePlacement>(() => ({ pieceId: null, placement: null }));

export function showLivePlacement(pieceId: string, placement: Placement): void {
  useLiveTextPlacement.setState({ pieceId, placement });
}

export function clearLivePlacement(): void {
  useLiveTextPlacement.setState({ pieceId: null, placement: null });
}
