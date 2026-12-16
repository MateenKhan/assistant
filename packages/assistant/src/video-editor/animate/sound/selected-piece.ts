import { useSyncExternalStore } from 'react';
import type { Equaliser } from '../../cutting-room/equaliser/equaliser';
import { installSoundPieceKinds } from './kinds';
import { type SoundPieceFacts, type SoundPieceFeatures, type SoundPieceKind, soundPieceKinds } from './sound-piece-kinds';

installSoundPieceKinds();

export type SoundPiece = { readonly kind: SoundPieceKind; readonly facts: SoundPieceFacts };

export type PieceSpan = { readonly startMs: number; readonly lengthMs: number };

type Found = { readonly kind: SoundPieceKind; readonly record: object };

type Cache = { found: Found | null; piece: SoundPiece | null };

function foundBy(pick: (kind: SoundPieceKind) => string | null): Found | null {
  const kinds = soundPieceKinds();
  for (let at = kinds.length - 1; at >= 0; at -= 1) {
    const kind = kinds[at];
    const id = pick(kind);
    const record = id === null ? null : kind.recordOf(id);
    if (record) return { kind, record };
  }
  return null;
}

function selectedFound(): Found | null {
  return foundBy((kind) => kind.selectedId());
}

function pickedFound(): Found | null {
  return selectedFound() ?? foundBy((kind) => kind.fallbackId?.() ?? null);
}

function pieceFrom(cache: Cache, found: Found | null): SoundPiece | null {
  if (found?.kind === cache.found?.kind && found?.record === cache.found?.record) return cache.piece;
  cache.found = found;
  cache.piece = found ? { kind: found.kind, facts: found.kind.factsOf(found.record) } : null;
  return cache.piece;
}

const selectedCache: Cache = { found: null, piece: null };
const pickedCache: Cache = { found: null, piece: null };

function subscribeAll(listener: () => void): () => void {
  const offs = soundPieceKinds().map((kind) => kind.subscribe(listener));
  return () => {
    for (const off of offs) off();
  };
}

export function selectedSoundPiece(): SoundPiece | null {
  return pieceFrom(selectedCache, selectedFound());
}

export function pickedSoundPiece(): SoundPiece | null {
  return pieceFrom(pickedCache, pickedFound());
}

export function useSelectedSoundPiece(): SoundPiece | null {
  return useSyncExternalStore(subscribeAll, selectedSoundPiece, selectedSoundPiece);
}

export function usePickedSoundPiece(): SoundPiece | null {
  return useSyncExternalStore(subscribeAll, pickedSoundPiece, pickedSoundPiece);
}

export function pieceSpan(piece: SoundPiece): PieceSpan {
  return { startMs: piece.facts.startMs, lengthMs: piece.facts.lengthMs };
}

export function pieceName(piece: SoundPiece): string {
  return piece.facts.name;
}

export function pieceEqualiser(piece: SoundPiece): Equaliser | undefined {
  return piece.facts.equaliser;
}

export function setPieceEqualiser(piece: SoundPiece, next: Equaliser): void {
  piece.kind.features.equaliser?.(piece.facts.id, next);
}

export function pieceId(piece: SoundPiece): string {
  return piece.facts.id;
}

export function selectedPieceWith(has: (features: SoundPieceFeatures) => boolean): SoundPiece | null {
  const found = foundBy((kind) => (has(kind.features) ? kind.selectedId() : null));
  return found ? { kind: found.kind, facts: found.kind.factsOf(found.record) } : null;
}
