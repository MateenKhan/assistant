export type MeasureLine = (text: string) => number;

const WORD_GAP = ' ';
const SHORT_WORD_LETTERS = 2;
const SHORT_TAIL_COST_PER_BASE_SIZE = 3;
const UNEVEN_COST_PER_BASE_SIZE = 1.25;
const UNEVEN_SHARE = 0.6;
const TRAILING_MARKS = /[.,!?;:…"')\]]+$/u;

function coreLength(word: string): number {
  return Array.from(word.replace(TRAILING_MARKS, '')).length;
}

export function balancedLines(words: readonly string[], measure: MeasureLine, maxWidth: number, baseSize: number): string[] {
  const whole = words.join(WORD_GAP);
  if (words.length < 2 || measure(whole) <= maxWidth) return [whole];
  let best: { cost: number; fits: boolean; lines: string[] } | null = null;
  for (let split = 1; split < words.length; split += 1) {
    const top = words.slice(0, split).join(WORD_GAP);
    const bottom = words.slice(split).join(WORD_GAP);
    const topWidth = measure(top);
    const bottomWidth = measure(bottom);
    const fits = topWidth <= maxWidth && bottomWidth <= maxWidth;
    const shortTail = coreLength(words[split - 1]) <= SHORT_WORD_LETTERS ? SHORT_TAIL_COST_PER_BASE_SIZE * baseSize : 0;
    const uneven = topWidth < bottomWidth * UNEVEN_SHARE ? UNEVEN_COST_PER_BASE_SIZE * baseSize : 0;
    const cost = Math.max(topWidth, bottomWidth) + shortTail + uneven;
    if (!best || (fits && !best.fits) || (fits === best.fits && cost < best.cost)) best = { cost, fits, lines: [top, bottom] };
  }
  return best ? best.lines : [whole];
}
