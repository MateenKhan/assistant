export type WordSpan = { readonly text: string; readonly start: number };

const isSpace = (character: string): boolean => character.trim() === '';

export function wordSpans(text: string): WordSpan[] {
  const spans: WordSpan[] = [];
  let start = -1;
  for (let index = 0; index <= text.length; index += 1) {
    const ends = index === text.length || isSpace(text[index]);
    if (ends && start >= 0) {
      spans.push({ text: text.slice(start, index), start });
      start = -1;
    } else if (!ends && start < 0) start = index;
  }
  return spans;
}

export function captionWords(text: string): string[] {
  return wordSpans(text).map((span) => span.text);
}

export function letterCount(word: string): number {
  return Array.from(word).length;
}
