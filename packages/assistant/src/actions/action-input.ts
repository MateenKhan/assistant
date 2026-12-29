import type { ChatSelection } from './selection';

/* keep: A host-supplied vocabulary for local actions. Only listed values may fill slots.
 * The original question stays in the transcript and goes to the model on fallback.
 */
export type ActionInput = {
  readonly phrases: readonly string[];
  /** Optional, literal courtesy words around a complete request. */
  readonly prefixes?: readonly string[];
  readonly suffixes?: readonly string[];
  /** Only these explicit request openings can also end in a question mark. */
  readonly requestOpenings?: readonly string[];
  readonly command: string;
  /** Copy these unsigned decimal slots verbatim. The host still checks range and units. */
  readonly numbers?: readonly string[];
  readonly values?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /* keep: Restrict these phrases to a live selection that permits this action. */
  readonly requiresAction?: string;
};

const slot = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
const fold = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
const literal = (text: string) => text.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');

function affix(terms: readonly string[] | undefined, leading: boolean) {
  const options = terms?.map(fold).filter(Boolean).map(literal);
  if (!options?.length) return '';
  const choice = '(?:' + options.join('|') + ')';
  return leading ? '(?:' + choice + ',? )?' : '(?:,? ' + choice + ')?';
}

export function requestOpening(terms: readonly string[] | undefined) {
  const options = terms?.map(fold).filter(Boolean).sort((a, b) => b.length - a.length).map(literal);
  return options?.length ? new RegExp('^(?:' + options.join('|') + '),? ', 'u') : undefined;
}

export function actionInputFor(rules: readonly ActionInput[]) {
  const match = actionInputMatcher(rules);
  return (text: string, selection?: ChatSelection) => match(text, selection) ?? text;
}

export function actionInputMatcher(rules: readonly ActionInput[]) {
  const patterns = rules.flatMap(({ phrases, command, values, numbers = [], requiresAction, prefixes, suffixes, requestOpenings }) => {
    const opening = requestOpening(requestOpenings);
    const start = affix(prefixes, true);
    const end = affix(suffixes, false);
    const choices = new Map(Object.entries(values ?? {}).map(([key, entries]) => {
      const options = new Map(Object.entries(entries).map(([label, value]) => [fold(label), value] as const));
      if (!options.size || options.has('')) throw new Error('Empty action input options for ' + key);
      return [key, options] as const;
    }));
    if (numbers.some(name => choices.has(name))) throw new Error('Conflicting numeric and named action input slots');
    return phrases.map((phrase) => {
      const names: string[] = [];
      const parts = phrase.trim().replace(/\s+/g, ' ').split(slot);
      const source = parts.map((part, index) => {
        if (index % 2 === 0) return literal(part.toLowerCase());
        const options = choices.get(part);
        if ((!options && !numbers.includes(part)) || names.includes(part)) throw new Error('Unknown or repeated action input slot: ' + part);
        names.push(part);
        if (!options) return '(\\d{1,12}(?:\\.\\d{1,8})?)';
        return '(' + [...options.keys()].map(literal).join('|') + ')';
      }).join('');
      if (!source || !command.trim() || [...command.matchAll(slot)].some(([, key]) => !names.includes(key!))) {
        throw new Error('Invalid action input template: ' + phrase);
      }
      return { pattern: new RegExp('^' + start + source + end + '$', 'u'), names, choices, command, requiresAction, opening };
    });
  });
  return (text: string, selection?: ChatSelection): string | undefined => {
    const input = fold(text).replace(/[.!।]$/, '').trimEnd();
    for (const { pattern, names, choices, command, requiresAction, opening } of patterns) {
      if (requiresAction !== undefined && !selection?.actions.includes(requiresAction)) continue;
      const request = opening?.exec(input);
      const body = request ? input.slice(request[0].length).replace(/[?？؟]$/, '').trimEnd() : input;
      const match = pattern.exec(body);
      if (!match) continue;
      const values = new Map(names.map((name, index) => [name, choices.get(name)?.get(match[index + 1]!) ?? match[index + 1]!]));
      return command.replace(slot, (_, name: string) => values.get(name)!);
    }
    return undefined;
  };
}
