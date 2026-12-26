const UNSPACED = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}\\u3000-\\u303f\\uff00-\\uffef]';

const UNSPACED_END = new RegExp(`${UNSPACED}$`, 'u');

const UNSPACED_START = new RegExp(`^${UNSPACED}`, 'u');

function needsGap(text: string, words: string): boolean {
  if (text === '' || /\s$/.test(text)) return false;
  return !(UNSPACED_END.test(text) && UNSPACED_START.test(words));
}

export function appendWords(text: string, spoken: string): string {
  const words = spoken.trim();
  if (words === '') return text;
  return `${text}${needsGap(text, words) ? ' ' : ''}${words}`;
}
