import type { Clip, Edit } from '../model/timeline';
import { findItem, withVideoLayer } from '../model/tracks';
import { withFraming, type PieceFraming } from './framing';

function framed<T extends Clip>(piece: T, change: (framing: PieceFraming) => PieceFraming): T {
  if (piece.kind === 'title') return piece;
  return withFraming(piece, change(piece));
}

export function framePiece(edit: Edit, itemId: string, change: (framing: PieceFraming) => PieceFraming): Edit {
  const place = findItem(edit, itemId);
  if (!place || place.kind !== 'video') return edit;
  if (place.main) {
    const clips = [...edit.clips];
    clips[place.index] = framed(place.item, change);
    return { ...edit, clips };
  }
  return withVideoLayer(edit, place.trackId, (items) => items.map((each, index) => (index === place.index ? framed(each, change) : each)));
}

export function framingOf(piece: Clip): PieceFraming {
  return piece.kind === 'title' ? {} : piece;
}
