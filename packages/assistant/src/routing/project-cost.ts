import { tokenCost, type ModelPrice } from '../token-cost';
import type { Outcome, Suite } from './benchmark';

export type TokenUse = { in?: number; out?: number; cacheRead?: number; cacheWrite?: number };

export function taskCost(tokens?: TokenUse, price?: ModelPrice) {
  if (!price || tokens?.in == null || tokens.out == null) return;
  if (![price.in, price.out, price.cacheRead ?? 0, price.cacheWrite ?? 0].every(n => Number.isFinite(n) && n >= 0)) return;
  if (![tokens.in, tokens.out, tokens.cacheRead ?? 0, tokens.cacheWrite ?? 0].every(n => Number.isSafeInteger(n) && n >= 0)) return;
  if ((tokens.cacheRead ?? 0) + (tokens.cacheWrite ?? 0) > tokens.in) return;
  return tokenCost({ ...tokens, in: tokens.in, out: tokens.out }, price, 1_000_000);
}

function sum(tasks: { cost?: number }[]) {
  if (!tasks.length || tasks.some(task => task.cost === undefined)) return;
  return tasks.reduce((n, task) => n + (task.cost ?? 0), 0);
}

export function costReport(suite: Suite, outcomes: Outcome[], price?: ModelPrice) {
  const tasks = suite.cases.map((item, i) => ({
    ...item, index: i, outcome: outcomes[i], cost: taskCost(outcomes[i]?.usage, price),
  }));
  const project = tasks.filter(task => task.stage);
  const stages = [...new Set(project.map(task => task.stage))].map(stage => {
    const list = project.filter(item => item.stage === stage);
    return { stage, tasks: list, cost: sum(list) };
  });
  return {
    stages,
    count: project.length,
    passed: project.filter(task => task.outcome?.pass).length,
    project: project.every(task => task.outcome?.pass) ? sum(project) : undefined,
    diagnostics: sum(tasks.filter(task => !task.stage)),
    total: sum(tasks),
    tasks,
  };
}

export function valueScore(quality: number, cost: number | undefined, budget: number) {
  if (cost === undefined || !Number.isFinite(budget) || budget <= 0) return;
  return Math.round((quality * 0.85 + 15 / (1 + cost / budget)) * 10) / 10;
}
