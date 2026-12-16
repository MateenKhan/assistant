import { type SoundPiece, selectedSoundPiece, useSelectedSoundPiece } from './selected-piece';

function cutsAt(piece: SoundPiece | null, atMs: number): piece is SoundPiece {
  if (!piece?.kind.features.split) return false;
  const { startMs, lengthMs } = piece.facts;
  return atMs > startMs && atMs < startMs + lengthMs;
}

export function splitSelectedSoundAt(atMs: number): boolean {
  const piece = selectedSoundPiece();
  if (!cutsAt(piece, atMs)) return false;
  piece.kind.features.split?.(piece.facts.id, atMs);
  return true;
}

export function useSelectedSoundSplitReady(atMs: number): boolean {
  return cutsAt(useSelectedSoundPiece(), atMs);
}
