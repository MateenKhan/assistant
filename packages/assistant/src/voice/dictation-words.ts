import type { RecognitionResultEvent } from './voice-devices';

type Phrase = { readonly text: string; readonly settled: boolean };

const SPACELESS_LANGUAGE = /^(zh|yue|ja|th|lo|km|my)\b/i;

const GAPS_AND_MARKS = /[\s\p{P}]+/gu;

function bare(text: string): string {
  return text.toLowerCase().replace(GAPS_AND_MARKS, ' ').trim();
}

function growsFrom(before: string, after: string, spaced: boolean): boolean {
  const start = bare(before);
  const whole = bare(after);
  if (start === '' || !whole.startsWith(start)) return false;
  return !spaced || whole.length === start.length || whole.charAt(start.length) === ' ';
}

function mergeRepeats(heard: readonly Phrase[], spaced: boolean, join: (phrases: readonly Phrase[]) => string): Phrase[] {
  let phrases: Phrase[] = [];
  for (const phrase of heard) {
    const last = phrases[phrases.length - 1];
    if (last === undefined) {
      phrases.push(phrase);
      continue;
    }
    const same = bare(last.text) === bare(phrase.text);
    const saidTwice = same && last.settled && phrase.settled;
    const merged: Phrase = { text: phrase.text, settled: phrase.settled || (same && last.settled) };
    if (saidTwice) phrases.push(phrase);
    else if (growsFrom(join(phrases), phrase.text, spaced)) phrases = [merged];
    else if (growsFrom(last.text, phrase.text, spaced)) phrases[phrases.length - 1] = merged;
    else if (phrase.settled || !growsFrom(phrase.text, last.text, spaced)) phrases.push(phrase);
  }
  return phrases;
}

export function dictatedWords(results: RecognitionResultEvent['results'], language: string, repeatsPhrases: boolean): string {
  const spaced = !SPACELESS_LANGUAGE.test(language);
  const join = (phrases: readonly Phrase[]): string => phrases.map((phrase) => phrase.text).join(spaced ? ' ' : '');
  const heard: Phrase[] = [];
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    const best = result?.[0];
    const text = (best?.transcript ?? '').replace(/\s+/g, ' ').trim();
    if (text !== '') heard.push({ text, settled: result?.isFinal === true && (best?.confidence ?? 0) > 0 });
  }
  return join(repeatsPhrases ? mergeRepeats(heard, spaced, join) : heard);
}
