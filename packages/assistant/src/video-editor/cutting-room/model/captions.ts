import { NEUTRAL_PLACEMENT, type Placement } from '../placement/placement';
import { DEFAULT_CAPTION_ITEM, isCaption } from '../text/caption-item';
import { captionWords } from '../text/caption-words';
import { replaceText, findText } from './text-items';
import { TEXT_MIN_MS, textPiece, type TextPiece } from './text-piece';
import type { Edit } from './timeline';

export const CAPTION_START_SCALE_PERCENT = 75;
export const CAPTION_START_Y_SHORT_SIDES = 0.35;
export const CAPTION_MOST_WORDS = 6;

export const CAPTION_START_PLACEMENT: Placement = { ...NEUTRAL_PLACEMENT, scalePercent: CAPTION_START_SCALE_PERCENT, y: CAPTION_START_Y_SHORT_SIDES };

const SENTENCE_ENDS = ['.', '!', '?', '…'];

export function captionPiece(id: string, startMs: number): TextPiece {
  return { ...textPiece(id, startMs, DEFAULT_CAPTION_ITEM), placement: CAPTION_START_PLACEMENT };
}

function sentencesOf(words: readonly string[]): string[][] {
  const sentences: string[][] = [];
  let current: string[] = [];
  for (const word of words) {
    current.push(word);
    if (SENTENCE_ENDS.includes(word[word.length - 1])) {
      sentences.push(current);
      current = [];
    }
  }
  if (current.length > 0) sentences.push(current);
  return sentences;
}

function evenGroups(words: readonly string[], most: number): string[][] {
  const groups = Math.ceil(words.length / most);
  return Array.from({ length: groups }, (_, group) => words.slice(Math.round((group * words.length) / groups), Math.round(((group + 1) * words.length) / groups)));
}

export function captionChunks(text: string, most = CAPTION_MOST_WORDS): string[][] {
  return sentencesOf(captionWords(text)).flatMap((sentence) => evenGroups(sentence, most));
}

export function chunkLengthsMs(chunks: readonly (readonly string[])[], lengthMs: number): number[] {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  let reached = 0;
  let previousEnd = 0;
  return chunks.map((chunk) => {
    reached += chunk.length;
    const end = Math.round((lengthMs * reached) / total);
    const length = end - previousEnd;
    previousEnd = end;
    return length;
  });
}

export function captionSplitPieces(piece: TextPiece, newId: () => string): TextPiece[] | null {
  if (!isCaption(piece.content)) return null;
  const chunks = captionChunks(piece.content.words);
  if (chunks.length < 2) return null;
  const lengths = chunkLengthsMs(chunks, piece.lengthMs);
  if (lengths.some((length) => length < TEXT_MIN_MS)) return null;
  let startMs = piece.startMs;
  return chunks.map((chunk, index) => {
    const part: TextPiece = { ...piece, id: index === 0 ? piece.id : newId(), startMs, lengthMs: lengths[index], content: { ...piece.content, words: chunk.join(' ') } };
    startMs += lengths[index];
    return part;
  });
}

export function splitCaption(edit: Edit, itemId: string, newId: () => string): Edit {
  const place = findText(edit, itemId);
  const pieces = place ? captionSplitPieces(place.item, newId) : null;
  return pieces ? replaceText(edit, itemId, pieces) : edit;
}
