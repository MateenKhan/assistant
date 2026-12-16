import { type Film, type TextPiece, textKit } from '../../packages/text';

export function findPiece(film: Film, pieceId: string): TextPiece | null {
  for (const track of film.textTracks) {
    const piece = track.items.find((item) => item.id === pieceId);
    if (piece) return piece;
  }
  return null;
}

export function withPieceOnNewTrack(film: Film, piece: TextPiece, trackId: string): Film {
  return { ...film, textTracks: [...film.textTracks, { id: trackId, items: [piece] }] };
}

export function isOverlayPiece(piece: TextPiece): boolean {
  return textKit().isOverlay(piece);
}
