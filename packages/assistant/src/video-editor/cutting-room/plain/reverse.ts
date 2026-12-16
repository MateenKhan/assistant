import type { Clip, Edit } from '../model/timeline';
import { framePiece } from './framed-pieces';

export const REVERSE_LONGEST_MS = 20_000;
const MS_PER_SECOND = 1000;

export const REVERSE_TOO_LONG = `Reverse works on pieces up to ${REVERSE_LONGEST_MS / MS_PER_SECOND} s, so a phone can keep up; split this piece first`;
export const REVERSE_VIDEO_ONLY = 'Only a video piece can play backwards';

export function reverseReason(clip: Clip): string | null {
  if (clip.kind !== 'take') return REVERSE_VIDEO_ONLY;
  if (!clip.reversed && clip.outMs - clip.inMs > REVERSE_LONGEST_MS) return REVERSE_TOO_LONG;
  return null;
}

export function toggledReverse(edit: Edit, itemId: string, clip: Clip): Edit {
  if (reverseReason(clip) !== null) return edit;
  return framePiece(edit, itemId, (framing) => ({ ...framing, reversed: !framing.reversed }));
}
