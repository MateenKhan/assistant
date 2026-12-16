export type CodeRole = 'text' | 'keyword' | 'string' | 'comment';

export type CodeToken = {
  readonly role: CodeRole;
  readonly text: string;
};

export type TokenRule = {
  readonly role: Exclude<CodeRole, 'text'>;
  readonly source: string;
};

export type Grammar = {
  readonly rules: readonly TokenRule[];
  readonly flags?: string;
};

const compiled = new WeakMap<Grammar, RegExp>();

function compile(grammar: Grammar): RegExp {
  const known = compiled.get(grammar);
  if (known) return known;
  const pattern = new RegExp(grammar.rules.map((rule) => `(${rule.source})`).join('|'), `g${grammar.flags ?? ''}`);
  compiled.set(grammar, pattern);
  return pattern;
}

function matchedRole(grammar: Grammar, match: RegExpExecArray): CodeRole {
  for (let index = 0; index < grammar.rules.length; index += 1) {
    if (match[index + 1] !== undefined) return grammar.rules[index]?.role ?? 'text';
  }
  return 'text';
}

export function highlight(source: string, grammar: Grammar | null): CodeToken[] {
  if (!grammar || grammar.rules.length === 0) return [{ role: 'text', text: source }];
  const pattern = compile(grammar);
  pattern.lastIndex = 0;
  const tokens: CodeToken[] = [];
  let at = 0;
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) {
    if (match[0] === '') {
      pattern.lastIndex += 1;
      continue;
    }
    if (match.index > at) tokens.push({ role: 'text', text: source.slice(at, match.index) });
    tokens.push({ role: matchedRole(grammar, match), text: match[0] });
    at = match.index + match[0].length;
  }
  if (at < source.length) tokens.push({ role: 'text', text: source.slice(at) });
  return tokens;
}
