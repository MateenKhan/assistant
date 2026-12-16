import { marksInSpan, shownBeats, type SoundSpan } from '../beats/beat-marks';
import type { IndexedLane, LanePiece } from '../lanes/window-math';
import { waveBeats } from './wave-cache';
import { soundKey } from './wave-sources';

const byTime = (one: number, other: number): number => one - other;

export function spanOfPiece(piece: LanePiece): SoundSpan | null {
  return piece.sound ? { startMs: piece.startMs, lengthMs: piece.lengthMs, inMs: piece.sound.inMs, rate: piece.sound.rate } : null;
}

export function pieceMarks(piece: LanePiece): number[] {
  const span = spanOfPiece(piece);
  if (!span || !piece.sound || !piece.beats?.on) return [];
  const found = waveBeats(soundKey(piece.sound.source));
  return found ? marksInSpan(shownBeats(found, piece.beats), span) : [];
}

export function beatTargets(lanes: readonly IndexedLane[], exceptId: string | null): number[] {
  const targets: number[] = [];
  for (const { sorted } of lanes) {
    for (const piece of sorted) if (piece.id !== exceptId && piece.beats?.on) for (const mark of pieceMarks(piece)) targets.push(mark);
  }
  return targets.sort(byTime);
}
