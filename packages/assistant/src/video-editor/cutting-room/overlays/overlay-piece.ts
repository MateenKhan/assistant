import { findText, placeText, replaceText } from '../model/text-items';
import { textPiece, type TextPiece } from '../model/text-piece';
import type { Edit } from '../model/timeline';
import { addTextTrack } from '../model/tracks';
import { FIRST_FONT, fontRow } from '../text/font-catalogue';
import { DEFAULT_TEXT_ITEM, type TextItem } from '../text/text-item';
import { OVERLAY_ACCENT, type OverlayFields } from './overlay-fields';
import type { OverlayBox, OverlayPaint } from './overlay-paint';
import { overlayRow, type OverlayRow } from './overlay-rows';

export const OVERLAY_INK = '#000000';
export const OVERLAY_FONT_ID = 'montserrat';

export type OverlayPiece = TextPiece & { readonly overlay: OverlayFields };

export interface OverlayJob {
  readonly kindId: string;
  readonly box: OverlayBox;
  readonly paint: OverlayPaint;
}

export function isOverlay(piece: TextPiece): piece is OverlayPiece {
  return piece.overlay !== undefined && overlayRow(piece.overlay.kindId) !== undefined;
}

export function overlayName(piece: TextPiece): string | null {
  return piece.overlay ? overlayRow(piece.overlay.kindId)?.name ?? null : null;
}

function overlayContent(row: OverlayRow): TextItem {
  return { ...DEFAULT_TEXT_ITEM, words: row.words, colour: OVERLAY_INK, fontId: fontRow(OVERLAY_FONT_ID) ? OVERLAY_FONT_ID : FIRST_FONT.id };
}

export function overlayPiece(id: string, startMs: number, row: OverlayRow): OverlayPiece {
  return { ...textPiece(id, startMs, overlayContent(row)), placement: row.placement, overlay: { kindId: row.id, accent: OVERLAY_ACCENT } };
}

export function withOverlayAt(film: Edit, playMs: number, row: OverlayRow, pieceId: string, newTrackId: string): Edit {
  const piece = overlayPiece(pieceId, playMs, row);
  for (const track of film.textTracks) {
    if (track.items.length === 0 || !track.items.every(isOverlay)) continue;
    const next = placeText(film, track.id, piece);
    if (next !== film) return next;
  }
  return placeText(addTextTrack(film, newTrackId), newTrackId, piece);
}

function withOverlay(film: Edit, itemId: string, change: (piece: OverlayPiece) => OverlayPiece): Edit {
  const place = findText(film, itemId);
  if (!place || !isOverlay(place.item)) return film;
  return replaceText(film, itemId, [change(place.item)]);
}

export function withOverlayKind(film: Edit, itemId: string, row: OverlayRow): Edit {
  return withOverlay(film, itemId, (piece) => {
    const before = overlayRow(piece.overlay.kindId);
    const words = before && piece.content.words === before.words ? row.words : piece.content.words;
    return { ...piece, content: { ...piece.content, words }, overlay: { ...piece.overlay, kindId: row.id } };
  });
}

export function withOverlayAccent(film: Edit, itemId: string, accent: string): Edit {
  return withOverlay(film, itemId, (piece) => ({ ...piece, overlay: { ...piece.overlay, accent } }));
}

const jobs = new WeakMap<TextPiece, OverlayJob>();

export function overlayJobOf(piece: TextPiece): OverlayJob | null {
  if (!isOverlay(piece)) return null;
  const known = jobs.get(piece);
  if (known) return known;
  const row = overlayRow(piece.overlay.kindId);
  if (!row) return null;
  const family = (fontRow(piece.content.fontId) ?? FIRST_FONT).family;
  const job: OverlayJob = { kindId: row.id, box: row.box, paint: { words: piece.content.words, ink: piece.content.colour, accent: piece.overlay.accent, family } };
  jobs.set(piece, job);
  return job;
}
