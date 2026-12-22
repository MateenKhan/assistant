export type NamingSettings = {
  readonly nameWords: number;
  readonly nameMaxWords: number;
  readonly nameMaxChars: number;
  readonly titleWords: number;
  readonly titleMaxChars: number;
  readonly fillerWords: readonly string[];
};

export const NAMING_DEFAULTS: Readonly<NamingSettings> = {
  nameWords: 2,
  nameMaxWords: 3,
  nameMaxChars: 28,
  titleWords: 10,
  titleMaxChars: 80,
  fillerWords: [
    'a', 'an', 'the', 'how', 'do', 'does', 'did', 'i', 'can', 'could', 'you', 'please', 'what', 'is', 'are', 'to', 'me', 'my',
    'we', 'tell', 'show', 'about', 'of', 'in', 'on', 'for', 'hi', 'hello', 'hey', 'and', 'it', 'this', 'that', 'would',
    'should', 'will', 'want', 'need', 'with', 'there', 'which', 'why', 'where', 'when', 'help', 'get', 'make', 'use',
  ],
};

const WORD = /[\p{L}\p{N}\p{M}]+/gu;
const ONLY_DIGITS = /^\p{N}+$/u;
const MARKS = /\p{M}+/gu;
const NO_SPACE_LETTER = '[\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}\\p{scx=Thai}\\p{scx=Lao}\\p{scx=Khmer}\\p{scx=Myanmar}]';
const NO_SPACE_SCRIPT = new RegExp(NO_SPACE_LETTER, 'u');
const NO_SPACE_END = new RegExp(`${NO_SPACE_LETTER}$`, 'u');

type Segmenter = { segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }> };

function segmenter(): Segmenter | null {
  const maker = (Intl as { Segmenter?: new (locale?: string, options?: { granularity: 'word' }) => Segmenter }).Segmenter;
  return maker ? new maker(undefined, { granularity: 'word' }) : null;
}

function cutLong(word: string, length: number): string[] {
  if (!NO_SPACE_SCRIPT.test(word)) return [word];
  const letters = Array.from(word);
  const parts: string[] = [];
  for (let at = 0; at < letters.length; at += length) parts.push(letters.slice(at, at + length).join(''));
  return parts;
}

export function wordsOf(text: string, limit = 64): string[] {
  const words: string[] = [];
  const found = segmenter();
  if (found) {
    for (const part of found.segment(text.slice(0, 2000))) {
      if (part.isWordLike) words.push(part.segment);
      if (words.length >= limit) break;
    }
    return words;
  }
  for (const match of text.slice(0, 2000).matchAll(WORD)) {
    words.push(...cutLong(match[0], 4));
    if (words.length >= limit) break;
  }
  return words.slice(0, limit);
}

export function foldText(text: string): string {
  return text.normalize('NFKD').replace(MARKS, '').toLocaleLowerCase();
}

function joinWords(words: readonly string[]): string {
  let joined = '';
  for (const word of words) {
    const glued = joined !== '' && NO_SPACE_END.test(joined) && NO_SPACE_SCRIPT.test(word);
    joined += joined === '' || glued ? word : ` ${word}`;
  }
  return joined;
}

function clip(text: string, maxChars: number): string {
  const letters = Array.from(text);
  return letters.length <= maxChars ? text : letters.slice(0, maxChars).join('').trimEnd();
}

function capital(text: string): string {
  const [first, ...rest] = Array.from(text);
  return first === undefined ? '' : first.toLocaleUpperCase() + rest.join('');
}

function fit(words: readonly string[], maxWords: number, maxChars: number): string {
  let kept = words.slice(0, Math.max(1, maxWords));
  while (kept.length > 1 && Array.from(joinWords(kept)).length > maxChars) kept = kept.slice(0, -1);
  return capital(clip(joinWords(kept), maxChars));
}

export function nameFrom(question: string, settings: NamingSettings = NAMING_DEFAULTS): string {
  const words = wordsOf(question);
  const fillers = new Set(settings.fillerWords.map(foldText));
  const meaningful = words.filter((word) => !fillers.has(foldText(word)) && !ONLY_DIGITS.test(word));
  return fit(meaningful.length > 0 ? meaningful : words, settings.nameWords, settings.nameMaxChars);
}

export function titleFrom(question: string, settings: NamingSettings = NAMING_DEFAULTS): string {
  return fit(wordsOf(question), settings.titleWords, settings.titleMaxChars);
}

export function clampName(name: string, settings: NamingSettings = NAMING_DEFAULTS): string {
  const words = name.trim().split(/\s+/).filter((word) => word !== '');
  return fit(words, settings.nameMaxWords, settings.nameMaxChars);
}

export function clampTitle(title: string, settings: NamingSettings = NAMING_DEFAULTS): string {
  return clip(title.trim().replace(/\s+/g, ' '), settings.titleMaxChars);
}

export function handName(name: string, settings: NamingSettings = NAMING_DEFAULTS): string {
  return clip(name.trim().replace(/\s+/g, ' '), settings.nameMaxChars * 2);
}

export function searchWords(query: string): string[] {
  return foldText(query)
    .split(/\s+/)
    .filter((word) => word !== '');
}

export function hasAllWords(text: string, words: readonly string[]): boolean {
  if (words.length === 0) return false;
  const folded = foldText(text);
  return words.every((word) => folded.includes(word));
}

export function excerptAround(text: string, words: readonly string[], radius = 60): string {
  const folded = foldText(text);
  const at = Math.max(0, folded.indexOf(words[0] ?? ''));
  const start = Math.max(0, at - radius);
  const piece = text.slice(start, at + radius).replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '…' : ''}${piece}${at + radius < text.length ? '…' : ''}`;
}

export function countWords(text: string): number {
  return wordsOf(text, 100000).length;
}

export function firstWords(text: string, maxWords: number): string {
  const parts = text.trim().split(/\s+/).filter((word) => word !== '');
  return parts.length <= maxWords ? parts.join(' ') : `${parts.slice(0, maxWords).join(' ')}…`;
}
