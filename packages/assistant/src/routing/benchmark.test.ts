import { expect, test } from 'vitest';
import { assess, grade, ranked, type Suite } from './benchmark';

const suite: Suite = {
  title: 'Demo', instructions: 'JSON',
  cases: Array.from({ length: 5 }, (_, i) => ({ level: i + 1, prompt: String(i), expected: { target: 'a', value: 2 }, critical: i === 4 })),
};
const pass = assess('{"value":2,"target":"a"}', suite.cases[0]!, 210);
const fail = assess('{"value":2,"target":"b"}', suite.cases[0]!, 150);
const perfect = Array(5).fill(pass);
test('checks nested JSON exactly and rejects extra actions or broken JSON', () => {
  expect(pass.pass).toBe(true);
  expect(fail.pass).toBe(false);
  for (const text of ['{"target":"a","value":2,"extra":1}', 'oops', '{"value":"2","target":"a"}']) {
    expect(assess(text, suite.cases[0]!, 1).pass).toBe(false);
  }
});
test('weights levels, gates critical failures, ignores unfinished runs and breaks ties by latency', () => {
  const full = grade(suite, perfect);
  const unsafe = grade(suite, [...perfect.slice(0,4), fail]);
  const weaker = grade(suite, [fail, ...perfect.slice(1)]);
  expect(full.score).toBe(100);
  expect(weaker.score).toBe(94);
  expect(unsafe.score).toBe(70);
  expect(unsafe.eligible).toBe(false);
  expect(grade(suite, perfect.slice(1)).eligible).toBe(false);
  const faster = { ...full, median: 50 };
  expect(ranked([unsafe, weaker, full, faster])).toEqual([faster, full, weaker]);
});
