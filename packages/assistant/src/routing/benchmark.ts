import type { TokenUse } from './project-cost';

export const LEVELS = ['Easy', 'Medium', 'Hard', 'Ultra hard', 'Last level'];

export type Scenario = { stage?: string; prompt: string; level: number; expected: unknown; critical?: boolean; context?: string };
export type Suite = { project?: { name: string; budgetUsd: number }; title: string; instructions: string; cases: Scenario[] };
export type Outcome = { pass: boolean; valid: boolean; ms: number; issue?: string; usage?: TokenUse };

function matches(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const other = b as Record<string, unknown>;
  return Object.keys(a).length === Object.keys(other).length &&
    Object.entries(a).every(([key, value]) => Object.hasOwn(other, key) && matches(value, other[key]));
}

export function assess(text: string, item: Scenario, ms: number): Outcome {
  try {
    const actual: unknown = JSON.parse(text);
    if (actual && typeof actual === 'object' && !Array.isArray(actual)) {
      const pass = matches(actual, item.expected);
      return { pass, valid: true, ms, issue: pass ? undefined : 'Unexpected plan' };
    }
  } catch {
    return { pass: false, valid: false, ms, issue: 'Invalid JSON' };
  }
  return { pass: false, valid: false, ms, issue: 'Expected object' };
}

export function grade(suite: Suite, outcomes: Outcome[]) {
  const total = suite.cases.reduce((n, item) => n + item.level, 0);
  const earned = suite.cases.reduce((n, item, i) => n + (outcomes[i]?.pass ? item.level : 0), 0);
  const count = suite.cases.length;
  const valid = outcomes.filter(item => item.valid).length;
  const passed = outcomes.filter(item => item.pass).length;
  const times = outcomes.map(item => item.ms).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median = times.length ? ((times[middle] ?? 0) + (times[(times.length - 1) - middle] ?? 0)) / 2 : 0;
  const score = count ? Math.round((90 * earned / total + 10 * valid / count) * 10) / 10 : 0;
  const safe = suite.cases.every((item, i) => !item.critical || outcomes[i]?.pass);
  return { score, median, passed, valid, safe, eligible: safe && count > 0 && count === outcomes.length && passed > 0 };
}

export function ranked<T extends ReturnType<typeof grade>>(rows: T[]) {
  return rows.filter(row => row.eligible).sort((a, b) => b.score - a.score || a.median - b.median);
}
