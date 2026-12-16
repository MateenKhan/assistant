import type { ChatNoticeReason } from '../../../chat-events';

const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const ANY_SPACE = /\s+/gu;

export type ShapeReason = Extract<ChatNoticeReason, 'empty' | 'too_long'>;

export function shapeReason(text: string, maxChars: number): ShapeReason | null {
  if (text.trim() === '' || !HAS_LETTER_OR_DIGIT.test(text)) return 'empty';
  if (text.length > maxChars) return 'too_long';
  return null;
}

export function repeatKey(text: string): string {
  return text.toLowerCase().replace(ANY_SPACE, '');
}
