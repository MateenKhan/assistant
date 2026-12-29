import { editDistance, editsAllowed } from '../search/rank';
import { actionInputFor, actionInputMatcher, requestOpening, type ActionInput } from './action-input';
import type { ChatSelection } from './selection';

export type ActionRecognition = {
  readonly protectedWords?: readonly string[];
  readonly protectedPatterns?: readonly RegExp[];
  readonly getProtectedWords?: (selection?: ChatSelection) => readonly string[];
  readonly fuzzy?: {
    /** Extra vocabulary for commands that the host parser reads directly. */
    readonly vocabulary?: readonly string[];
    /** Slot labels that may be matched as written but never serve as spelling suggestions. */
    readonly exactSlots?: readonly string[];
    readonly minLength?: number;
    /** Permit one omitted letter from a word at the configured minimum length. */
    readonly recoverMissingLetter?: boolean;
    readonly maxEdits?: 1 | 2;
    readonly maxCorrections?: number;
  };
};

const words = /[\p{L}\p{M}\p{N}_]+/gu;
const letters = /^[\p{L}\p{M}]+$/u;
const fold = (word: string) => word.normalize('NFC').toLowerCase();

function vocabulary(labels: readonly string[]) {
  return new Set(labels.flatMap(label => (label.match(words) ?? []).map(fold)));
}

function wordPattern(terms: readonly string[]): RegExp | undefined {
  const choices = terms.map(term => term.trim()).filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(term => term.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return choices.length
    ? new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])(?:' + choices.join('|') + ')(?![\\p{L}\\p{M}\\p{N}_])', 'giu')
    : undefined;
}

function protections(config: ActionRecognition) {
  const fixed = wordPattern(config.protectedWords ?? []);
  const patterns = (config.protectedPatterns ?? []).map(p =>
    new RegExp(p.source, p.flags.replace(/[gy]/g, '') + 'g'));
  return (selection?: ChatSelection) => {
    const live = wordPattern([
      ...(selection ? [selection.name, selection.ref] : []),
      ...(config.getProtectedWords?.(selection) ?? []),
    ]);
    const all = [...patterns, fixed, live];
    // Compare the actual substrings, including case and punctuation, across rewrites.
    return (text: string) => all.flatMap(pattern => pattern ? [...text.matchAll(pattern)]
      .filter(match => match[0].length > 0)
      .map(match => ({ at: match.index, value: match[0] })) : [])
      .sort((a, b) => a.at - b.at);
  };
}

type Token = { at: number; raw: string; key: string };

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : undefined;

// A visible letter may include combining marks. Only allow an intact swap or omission
// here, not substitution of an entire syllable. Keep the usual letter-level checks too.
function missingOrSwapped(input: string, target: string) {
  if (!segmenter || !/\p{M}/u.test(input + target)) return false;
  if (/^[a-z]+$/.test(input) !== /^[a-z]+$/.test(target)) return false;
  const a = Array.from(segmenter.segment(input), part => part.segment);
  const b = Array.from(segmenter.segment(target), part => part.segment);
  if (a.length < 2) return false;
  const i = b.findIndex((part, at) => part !== a[at]);
  if (i < 0) return false;
  if (b.length === a.length + 1) return a.slice(i).every((part, j) => part === b[i + j + 1]);
  return a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i]
    && a.slice(i + 2).every((part, j) => part === b[i + j + 2]);
}

function nearest(token: Token, candidates: Set<string>, options: NonNullable<ActionRecognition['fuzzy']>) {
  if (!letters.test(token.key) || token.key.length > 64) return;
  const allowed = editsAllowed(token.key, options.minLength);
  const dropped = !allowed && options.recoverMissingLetter && token.key.length >= 3;
  if (!allowed && !dropped) return;
  const limit = dropped ? 1 : Math.min(options.maxEdits ?? 1, allowed);
  let best = limit + 1;
  const matches: string[] = [];
  for (const candidate of candidates) {
    if (!letters.test(candidate) || candidate.length > 64) continue;
    if (dropped && (candidate.length <= token.key.length || !editsAllowed(candidate, options.minLength))) continue;
    let distance = editDistance(token.key, candidate, limit);
    if (distance > limit && missingOrSwapped(token.key, candidate)) distance = 1;
    if (distance > limit || distance > best) continue;
    if (distance < best) matches.length = 0;
    best = distance;
    matches.push(candidate);
  }
  return matches.length ? { matches, distance: best } : undefined;
}

export function localRecognizer<T>(
  parse: (text: string, selection?: ChatSelection) => T | null,
  inputs: readonly ActionInput[],
  config?: ActionRecognition,
) {
  if (!config) {
    const exact = actionInputFor(inputs);
    return (text: string, selection?: ChatSelection) => parse(exact(text, selection), selection);
  }
  const { fuzzy } = config;
  const protect = protections(config);
  const native = vocabulary(fuzzy?.vocabulary ?? []);
  const known = new Set(native);
  const rules = inputs.map(input => {
    const terms = vocabulary([
      ...(input.requestOpenings ?? []), ...(input.prefixes ?? []), ...(input.suffixes ?? []),
      ...input.phrases.map(phrase => phrase.replace(/\{\w+\}/g, ' ')),
    ]);
    for (const [name, entries] of Object.entries(input.values ?? {})) {
      const labels = vocabulary(Object.keys(entries));
      const exact = fuzzy?.exactSlots?.includes(name);
      for (const label of labels) {
        known.add(label);
        if (!exact) terms.add(label);
      }
    }
    for (const term of terms) known.add(term);
    return { match: actionInputMatcher([input]), terms, opening: requestOpening(input.requestOpenings) };
  });

  return (text: string, selection?: ChatSelection): T | null => {
    const read = protect(selection);
    const spans = read(text);
    const preserves = (next: string) => {
      const after = read(next);
      return after.length === spans.length && spans.every(({ value }, i) => value === after[i]?.value);
    };
    for (const rule of rules) {
      const exact = rule.match(text, selection);
      if (exact !== undefined) return parse(preserves(exact) ? exact : text, selection);
    }
    if (!fuzzy || text.length > 512 || /[\r\n]/u.test(text)) return parse(text, selection);
    const question = /[?？؟]/u.test(text);
    const normalized = text.trim().replace(/\s+/g, ' ').toLowerCase();
    // A host may answer a polite question with a generic clarification before
    // seeing the repaired request. Try only its explicitly opted-in rules first.
    const polite = rules.filter(rule => rule.opening?.test(normalized));
    if (!polite.length) {
      const original = parse(text, selection);
      if (original !== null || question) return original;
    }
    const fallback = () => polite.length ? parse(text, selection) : null;

    const unknown: Token[] = [];
    let nativeOnly = true;
    for (const match of text.matchAll(words)) {
      const raw = match[0];
      const at = match.index;
      if (spans.some(span => span.at < at + raw.length && span.at + span.value.length > at)) continue;
      const key = fold(raw);
      if (!known.has(key)) unknown.push({ at, raw, key });
      else if (!native.has(key)) nativeOnly = false;
    }
    if (!unknown.length || unknown.length > (fuzzy.maxCorrections ?? 2)) return fallback();

    let lowest = Infinity;
    const commands = new Set<string>();
    const consider = (terms: Set<string>, match?: ReturnType<typeof actionInputMatcher>) => {
      let variants = [''];
      let start = 0;
      let cost = 0;
      for (const token of unknown) {
        const hit = nearest(token, terms, fuzzy);
        if (!hit || cost + hit.distance > lowest) return;
        // Let the complete grammar resolve equal spellings. Never pick the first
        // spelling arbitrarily, or try a partial set of a large number of ties.
        if (variants.length * hit.matches.length > 32) return;
        cost += hit.distance;
        const gap = text.slice(start, token.at);
        variants = variants.flatMap(prefix => hit.matches.map(word => prefix + gap + word));
        start = token.at + token.raw.length;
      }
      for (const prefix of variants) {
        const corrected = prefix + text.slice(start);
        if (!preserves(corrected)) continue;
        const command = match ? match(corrected, selection) : corrected;
        if (command === undefined || !preserves(command)) continue;
        if (cost < lowest) commands.clear();
        lowest = cost;
        commands.add(command);
      }
    };
    for (const rule of polite.length ? polite : rules) consider(rule.terms, rule.match);
    if (!polite.length && nativeOnly && native.size && commands.size === 0) consider(native);
    const [candidate] = commands;
    return commands.size === 1 && candidate ? parse(candidate, selection) ?? fallback() : fallback();
  };
}
