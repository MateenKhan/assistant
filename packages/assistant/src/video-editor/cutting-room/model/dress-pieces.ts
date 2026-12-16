import { applyLookToAll } from '../look/apply-to-all';
import type { Look } from '../look/look';
import type { Placement } from '../placement/placement';
import { lookOf, withDressing, type PieceDressing } from './piece-dressing';
import type { PieceEffects } from './piece-effects';
import type { Clip, Edit, PlacedClip, VideoTrack } from './timeline';
import { findItem, withVideoLayer } from './tracks';

function dressedPiece(edit: Edit, itemId: string, change: (piece: PieceDressing) => PieceDressing): Edit {
  const place = findItem(edit, itemId);
  if (!place || place.kind !== 'video') return edit;
  if (place.main) {
    const clips = [...edit.clips];
    clips[place.index] = withDressing(place.item, change(place.item));
    return { ...edit, clips };
  }
  return withVideoLayer(edit, place.trackId, (items) => items.map((each, index) => (index === place.index ? withDressing(each, change(each)) : each)));
}

export function setPieceLook(edit: Edit, itemId: string, look: Look): Edit {
  return dressedPiece(edit, itemId, (piece) => ({ ...piece, look }));
}

export function setPiecePlacement(edit: Edit, itemId: string, placement: Placement): Edit {
  return dressedPiece(edit, itemId, (piece) => ({ ...piece, placement }));
}

export function setPieceEffects(edit: Edit, itemId: string, effects: PieceEffects): Edit {
  return dressedPiece(edit, itemId, (piece) => ({ ...piece, effects }));
}

function lookedAll<T extends Clip | PlacedClip>(pieces: readonly T[], look: Look): T[] {
  return applyLookToAll(pieces, look).map((piece) => withDressing(piece, piece));
}

export function applyPieceLookToAll(edit: Edit, itemId: string): Edit {
  const place = findItem(edit, itemId);
  if (!place || place.kind !== 'video') return edit;
  const look = lookOf(place.item);
  const videoLayers = edit.videoLayers.map((track): VideoTrack => ({ ...track, items: lookedAll(track.items, look) }));
  return { ...edit, clips: lookedAll(edit.clips, look), videoLayers };
}
