import { clampPlacement, type Placement } from '../placement/placement';
import type { TextItem } from '../text/text-item';
import { insertedByStart, overlapsAny, type Span } from './placed-items';
import { TEXT_MIN_MS, textEndMs, type TextPiece } from './text-piece';
import { clampTo, type Edge, type Edit } from './timeline';
import { findItem, trackKind } from './tracks';

export type TextPlace = { readonly trackId: string; readonly index: number; readonly item: TextPiece };

function textSpan(piece: TextPiece): Span {
  return { id: piece.id, startMs: piece.startMs, endMs: textEndMs(piece) };
}

function textItemsOf(edit: Edit, trackId: string): readonly TextPiece[] {
  return edit.textTracks.find((track) => track.id === trackId)?.items ?? [];
}

function withTextTrack(edit: Edit, trackId: string, items: readonly TextPiece[]): Edit {
  return { ...edit, textTracks: edit.textTracks.map((track) => (track.id === trackId ? { ...track, items } : track)) };
}

export function findText(edit: Edit, itemId: string): TextPlace | null {
  for (const track of edit.textTracks) {
    const index = track.items.findIndex((item) => item.id === itemId);
    if (index >= 0) return { trackId: track.id, index, item: track.items[index] };
  }
  return null;
}

function landed(edit: Edit, trackId: string, piece: TextPiece): Edit {
  const others = textItemsOf(edit, trackId).filter((item) => item.id !== piece.id);
  if (overlapsAny(others.map(textSpan), textSpan(piece))) return edit;
  return withTextTrack(edit, trackId, insertedByStart(others, piece));
}

function replacedText(edit: Edit, itemId: string, change: (piece: TextPiece) => TextPiece): Edit {
  const place = findText(edit, itemId);
  return place ? landed(edit, place.trackId, change(place.item)) : edit;
}

export function placeText(edit: Edit, trackId: string, piece: TextPiece): Edit {
  if (trackKind(edit, trackId) !== 'text' || findItem(edit, piece.id) || findText(edit, piece.id)) return edit;
  return landed(edit, trackId, { ...piece, startMs: Math.max(0, piece.startMs), lengthMs: Math.max(TEXT_MIN_MS, piece.lengthMs) });
}

export function moveText(edit: Edit, itemId: string, startMs: number): Edit {
  return replacedText(edit, itemId, (piece) => ({ ...piece, startMs: Math.max(0, startMs) }));
}

export function trimTextBy(piece: TextPiece, edge: Edge, deltaMs: number): TextPiece {
  if (edge === 'end') return { ...piece, lengthMs: Math.max(TEXT_MIN_MS, piece.lengthMs + deltaMs) };
  const shift = clampTo(deltaMs, -piece.startMs, piece.lengthMs - TEXT_MIN_MS);
  return { ...piece, startMs: piece.startMs + shift, lengthMs: piece.lengthMs - shift };
}

export function trimText(edit: Edit, itemId: string, edge: Edge, deltaMs: number): Edit {
  return replacedText(edit, itemId, (piece) => trimTextBy(piece, edge, deltaMs));
}

export function splitText(edit: Edit, itemId: string, filmMs: number, newId: string): Edit {
  const place = findText(edit, itemId);
  if (!place || findItem(edit, newId) || findText(edit, newId)) return edit;
  const localMs = filmMs - place.item.startMs;
  if (localMs < TEXT_MIN_MS || place.item.lengthMs - localMs < TEXT_MIN_MS) return edit;
  const first = { ...place.item, lengthMs: localMs };
  const second = { ...place.item, id: newId, startMs: filmMs, lengthMs: place.item.lengthMs - localMs };
  const items = [...textItemsOf(edit, place.trackId)];
  items.splice(place.index, 1, first, second);
  return withTextTrack(edit, place.trackId, items);
}

export function replaceText(edit: Edit, itemId: string, pieces: readonly TextPiece[]): Edit {
  const place = findText(edit, itemId);
  if (!place || pieces.some((piece) => piece.id !== itemId && (findItem(edit, piece.id) || findText(edit, piece.id)))) return edit;
  const items = [...textItemsOf(edit, place.trackId)];
  items.splice(place.index, 1, ...pieces);
  return withTextTrack(edit, place.trackId, items);
}

export function deleteText(edit: Edit, itemId: string): Edit {
  const place = findText(edit, itemId);
  if (!place) return edit;
  return withTextTrack(edit, place.trackId, textItemsOf(edit, place.trackId).filter((item) => item.id !== itemId));
}

export function moveTextToTrack(edit: Edit, itemId: string, trackId: string, startMs?: number): Edit {
  const place = findText(edit, itemId);
  if (!place || trackKind(edit, trackId) !== 'text') return edit;
  const piece = { ...place.item, startMs: Math.max(0, startMs ?? place.item.startMs) };
  if (place.trackId === trackId) return landed(edit, trackId, piece);
  const lifted = deleteText(edit, itemId);
  const moved = landed(lifted, trackId, piece);
  return moved === lifted ? edit : moved;
}

export function setTextContent(edit: Edit, itemId: string, content: TextItem): Edit {
  return replacedText(edit, itemId, (piece) => ({ ...piece, content }));
}

export function setTextPlacement(edit: Edit, itemId: string, placement: Placement): Edit {
  return replacedText(edit, itemId, (piece) => ({ ...piece, placement: clampPlacement(placement) }));
}
