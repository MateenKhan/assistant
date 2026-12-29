import { editDistance, editsAllowed } from '../search/rank';
import { actionInputFor, actionInputMatcher, type ActionInput } from './action-input';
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

function nearest(token: Token, candidates: Set<string>, options: NonNullable<ActionRecognition['fuzzy']>) {
  const limit = Math.min(options.maxEdits ?? 1, editsAllowed(token.key, options.minLength));
  if (!limit || !letters.test(token.key) || token.key.length > 64) return;
  let best = limit + 1;
  let word: string | undefined;
  for (const candidate of candidates) {
    if (!letters.test(candidate)) continue;
    const distance = editDistance(token.key, candidate, limit);
    if (distance > limit || distance > best) continue;
    word = distance === best ? undefined : candidate;
    best = distance;
  }
  return word && { word, distance: best };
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
      ...(input.prefixes ?? []), ...(input.suffixes ?? []),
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
    return { match: actionInputMatcher([input]), terms };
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
    const original = parse(text, selection);
    if (original !== null || !fuzzy || text.length > 512 || /[\r\n?？؟]/u.test(text)) return original;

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
    if (!unknown.length || unknown.length > (fuzzy.maxCorrections ?? 2)) return null;

    let lowest = Infinity;
    const commands = new Set<string>();
    const consider = (terms: Set<string>, match?: ReturnType<typeof actionInputMatcher>) => {
      let corrected = '';
      let start = 0;
      let cost = 0;
      for (const token of unknown) {
        const hit = nearest(token, terms, fuzzy);
        if (!hit) return;
        cost += hit.distance;
        corrected += text.slice(start, token.at) + hit.word;
        start = token.at + token.raw.length;
      }
      corrected += text.slice(start);
      if (cost > lowest || !preserves(corrected)) return;
      const command = match ? match(corrected, selection) : corrected;
      if (command === undefined || !preserves(command)) return;
      if (cost < lowest) commands.clear();
      lowest = cost;
      commands.add(command);
    };
    for (const rule of rules) consider(rule.terms, rule.match);
    if (nativeOnly && native.size && commands.size === 0) consider(native);
    const [candidate] = commands;
    return commands.size === 1 && candidate ? parse(candidate, selection) : null;
  };
}
