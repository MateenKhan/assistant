import { readPlacement } from '../placement/saved-placement';
import { readTextItem } from '../text/saved-form';
import { readOverlay } from '../overlays/overlay-fields';
import { overlapsAny, type Span } from './placed-items';
import { TEXT_MIN_MS, textEndMs, type TextPiece, type TextTrack } from './text-piece';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function savedPiece(saved: unknown): TextPiece | null {
  if (!isRecord(saved) || typeof saved.id !== 'string' || !finite(saved.startMs) || !finite(saved.lengthMs)) return null;
  const overlay = readOverlay(saved.overlay);
  return {
    id: saved.id,
    startMs: Math.max(0, saved.startMs),
    lengthMs: Math.max(TEXT_MIN_MS, saved.lengthMs),
    content: readTextItem(saved.content),
    placement: readPlacement(saved.placement),
    ...(overlay ? { overlay } : {}),
  };
}

function span(piece: TextPiece): Span {
  return { id: piece.id, startMs: piece.startMs, endMs: textEndMs(piece) };
}

function keptPieces(saved: readonly unknown[], used: Set<string>): TextPiece[] {
  const pieces = saved.flatMap((each) => savedPiece(each) ?? []).sort((a, b) => a.startMs - b.startMs);
  const kept: TextPiece[] = [];
  for (const piece of pieces) {
    const previous = kept[kept.length - 1];
    if (used.has(piece.id) || (previous && overlapsAny([span(previous)], span(piece)))) continue;
    used.add(piece.id);
    kept.push(piece);
  }
  return kept;
}

export function restoredTextTracks(saved: unknown): TextTrack[] {
  if (!Array.isArray(saved)) return [];
  const usedTracks = new Set<string>();
  const usedItems = new Set<string>();
  return saved.flatMap((track) => {
    if (!isRecord(track) || typeof track.id !== 'string' || !Array.isArray(track.items) || usedTracks.has(track.id)) return [];
    usedTracks.add(track.id);
    return [{ id: track.id, items: keptPieces(track.items, usedItems) }];
  });
}
