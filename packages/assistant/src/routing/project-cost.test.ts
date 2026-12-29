import { test, expect } from 'vitest';
import { taskCost, costReport, valueScore } from './project-cost';
import type { Suite } from './benchmark';

const prices = { in: 1, out: 3, cacheRead: 0.2, cacheWrite: 2 };
const usage = { in: 1000, out: 100, cacheRead: 100, cacheWrite: 50 };
const testCase = { prompt: 'x', level: 1, expected: {} };
const suite: Suite = { title: 'App', instructions: '', project: { name: 'Example', budgetUsd: 0.01 },
  cases: [testCase, { ...testCase, stage: 'A' }, { ...testCase, stage: 'A' }, { ...testCase, stage: 'B' }] };
const good = { usage, pass: true, valid: true, ms: 123 };

test('cost uses separate cache rates, preserves explicit free rates and detects missing data', () => {
  expect(taskCost(usage, prices)).toBeCloseTo(0.00127, 8);
  expect(taskCost(usage, { in: 0, out: 0 })).toBe(0);
  expect(taskCost(usage)).toBeUndefined();
  expect(taskCost(undefined, prices)).toBeUndefined();
  expect(taskCost({ ...usage, out: undefined }, prices)).toBeUndefined();
});

test('diagnostics excluded, all stages counted, failed project never earns cost points', () => {
  const all = [good, good, good, good];
  const cost = costReport(suite, all, prices);
  expect(cost.project).toBeCloseTo(0.00381, 8);
  expect(cost.total).toBeCloseTo(0.00508, 8);
  expect(cost.stages.map(stage => stage.tasks.length)).toEqual([2, 1]);
  expect(costReport(suite, all.slice(1), prices).project).toBeUndefined();
  const failed = costReport(suite, [...all.slice(1), { ...good, pass: false }], prices);
  expect(failed.project).toBeUndefined();
  expect(failed.total).toBeCloseTo(0.00508, 8);
  expect(valueScore(100, failed.project, 0.01)).toBeUndefined();
  expect(valueScore(100, 0.01, 0.01)).toBe(92.5);
  expect(valueScore(100, 0, 0.01)).toBe(100);
});
