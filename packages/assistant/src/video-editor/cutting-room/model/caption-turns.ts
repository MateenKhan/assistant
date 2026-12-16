import { isCaption } from '../text/caption-item';
import { NO_WORD, turnAt, wordTurnEnds } from '../text/caption-timing';
import { captionWords } from '../text/caption-words';
import { isRichItem } from '../text/rich-item';
import type { TextPiece, TextTrack } from './text-piece';

const KEY_JOIN = '#word-';

const turnsByPiece = new WeakMap<TextPiece, Float64Array>();

export function captionTurnEnds(piece: TextPiece): Float64Array {
  const known = turnsByPiece.get(piece);
  if (known) return known;
  const ends = wordTurnEnds(captionWords(piece.content.words), piece.lengthMs);
  turnsByPiece.set(piece, ends);
  return ends;
}

export function highlightAt(piece: TextPiece, localMs: number): number {
  if (!isCaption(piece.content)) return NO_WORD;
  return turnAt(captionTurnEnds(piece), piece.lengthMs, localMs);
}

export function captionImageKey(pieceId: string, word: number): string {
  return word === NO_WORD ? pieceId : `${pieceId}${KEY_JOIN}${word}`;
}

export function textImageKey(piece: TextPiece, localMs: number): string {
  if (isRichItem(piece.content)) return piece.id;
  return captionImageKey(piece.id, highlightAt(piece, localMs));
}

export function captionTurnTimes(textTracks: readonly TextTrack[]): number[] {
  const times: number[] = [];
  for (const track of textTracks) {
    for (const piece of track.items) {
      if (!isCaption(piece.content) || isRichItem(piece.content)) continue;
      for (const end of captionTurnEnds(piece)) times.push(piece.startMs + end);
    }
  }
  return times;
}
