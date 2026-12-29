import { ProjectCost, RateEditor, rates } from './ProjectCost';
import { costReport, valueScore } from './project-cost';
import { useEffect, useRef, useState } from 'react';
import { assess, grade, LEVELS, ranked, type Outcome, type Suite } from './benchmark';
import { provider, type Route } from './catalogue';
import type { DevicePool } from './device';

type RecordRow = Route & { at: number; outcomes: Outcome[]; error?: string };
type Report = ReturnType<typeof grade> & RecordRow & { rank?: number; quality: number; needsCost: boolean };

function load(pool: DevicePool, suite: Suite): RecordRow[] {
  try {
    const data = JSON.parse(pool.storage.getItem(pool.name + '.benchmark') ?? 'null');
    return data?.suite === JSON.stringify(suite) && Array.isArray(data.records) ? data.records : [];
  } catch {
    return [];
  }
}

function same(a: Route, b: Route) {
  return a.id === b.id && a.model === b.model && a.account === b.account;
}

function byCost(pool: DevicePool, suite: Suite) {
  return !!suite.project && pool.storage.getItem(pool.name + '.value') === 'on';
}

export function reports(pool: DevicePool, suite: Suite) {
  const saved = load(pool, suite);
  const scores: Report[] = pool.rows().flatMap(row => {
    const result = saved.find(item => same(row, item));
    if (!result || !row.enabled || !row.saved) return [];
    const grades = grade(suite, result.outcomes);
    const value = byCost(pool, suite) && suite.project
      ? valueScore(grades.score, costReport(suite, result.outcomes, rates(pool, row)).project, suite.project.budgetUsd)
      : grades.score;
    return [{ ...result, ...grades, quality: grades.score, score: value ?? grades.score,
      eligible: grades.eligible && value !== undefined, needsCost: value === undefined }];
  });
  ranked(scores).forEach((item, index) => { item.rank = index + 1; });
  return scores;
}

export function Score({ pool, suite, row }: { pool: DevicePool; suite: Suite; row: Route }) {
  const item = reports(pool, suite).find(entry => same(entry, row));
  const editor = suite.project && row.model && <RateEditor key={row.model} pool={pool} row={row} />;
  if (!item) return <><small>Unranked</small>{editor}</>;
  const complete = item.outcomes.length === suite.cases.length;
  return (
    <>
    <details className="ap-score">
      <summary data-testid={'score-' + row.id}>
        {item.rank ? 'Rank #' + item.rank : !complete ? 'Incomplete' : item.needsCost ? 'Cost pending' : 'Failed checks'}
        {complete && !item.needsCost && ' · ' + item.score + '/100'} · {item.passed}/{suite.cases.length} passed
      </summary>
      <small>Quality · {item.quality}/100</small>
      <small>{new Date(item.at).toLocaleString()} · {item.valid} JSON objects · {item.median} ms median</small>
      {item.error && <small>{item.error}</small>}
      {LEVELS.map((label, level) => {
        const cases = suite.cases.flatMap((test, i) => test.level === level + 1 ? [item.outcomes[i]] : []);
        return <small key={label}>{label} · {cases.filter(test => test?.pass).length}/{cases.length}</small>;
      })}
      {item.outcomes.map((result, i) => !result.pass && <small key={i}>#{i + 1} · {result.issue}</small>)}
    </details>
    {suite.project && <ProjectCost pool={pool} row={row} suite={suite} outcomes={item.outcomes} />}
    {editor}
    </>
  );
}

export function BenchmarkPanel({ pool, suite }: { pool: DevicePool; suite: Suite }) {
  const [level, setLevel] = useState(0);
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), [pool, suite]);
  const rows = pool.rows().filter(row => row.enabled && row.saved);
  const ready = rows.filter(row => {
    const health = pool.router.status(row.id);
    return !health.busy && !health.reason;
  });
  const cases = suite.cases.filter(item => !level || item.level === level);
  const order = ranked(reports(pool, suite));
  const calls = ready.length * cases.length;

  async function run() {
    if (controller.current || !calls) return;
    const names = ready.map(row => provider(row.id).label + ' / ' + row.model).join('\n');
    const cost = pool.tier === 'paid' ? 'These API requests cost money.' : 'These requests consume quota and may incur charges.';
    if (!window.confirm('Send up to ' + calls + ' benchmark requests? ' + cost + '\n' + names)) return;
    const control = new AbortController();
    controller.current = control;
    setRunning(true);
    const summary: string[] = [];
    try {
      for (const { id, model, account } of ready) {
        const row = { id, model, account };
        const outcomes: Outcome[] = [];
        let error: string | undefined;
        const label = provider(id).label;
        for (const test of cases) {
          if (control.signal.aborted) return;
          setStatus(label + ' · ' + (outcomes.length + 1) + '/' + cases.length + ' · ' + LEVELS[test.level - 1]);
          const start = performance.now();
          try {
            const answer = await pool.probe(row, suite.instructions, [test.context, test.prompt].filter(Boolean).join('\n'), control.signal);
            outcomes.push({ ...assess(answer.text, test, Math.round(performance.now() - start)), usage: answer.usage });
          } catch {
            error = pool.router.status(id).reason?.replace('_', ' ') ?? 'Check model, settings and browser access';
            break;
          }
        }
        if (control.signal.aborted) return;
        const passed = outcomes.filter(item => item.pass).length;
        summary.push(label + ' ' + passed + '/' + cases.length + (error ? ' (' + error + ')' : ''));
        if (!level) {
          const records = load(pool, suite).filter(item => item.id !== id);
          records.push({ ...row, at: Date.now(), outcomes, error });
          pool.storage.setItem(pool.name + '.benchmark', JSON.stringify({ suite: JSON.stringify(suite), records }));
          pool.router.refresh();
        }
      }
      setStatus(summary.join(' · '));
    } catch {
      setStatus('Could not save results. Check device storage.');
    } finally {
      controller.current = null;
      setRunning(false);
    }
  }

  return (
    <section className="ap-bench" aria-label="Model benchmark">
      <strong>{suite.title}</strong>
      <small>Compare action plans without editing a project. Same prompts for every model. No fallback.</small>
      {suite.project && <div className="ap-project">
        <small>{suite.project.name} · {suite.cases.filter(test => test.stage).length} project tasks · {suite.cases.filter(test => !test.stage).length} diagnostics</small>
        <label><input type="checkbox" data-testid="value-rank" checked={byCost(pool, suite)} disabled={running} onChange={event => {
          pool.storage.setItem(pool.name + '.value', event.target.checked ? 'on' : 'off');
          setStatus('');
          pool.router.refresh();
        }} /> Include project cost in ranking</label>
        {byCost(pool, suite) && <small>85% quality + up to 15 cost points. Half the cost points at ${suite.project.budgetUsd}. Requires a fully correct project, rates and usage.</small>}
      </div>}
      <div className="ap-actions">
        <select data-testid="bench-level" aria-label="Difficulty" value={level} disabled={running} onChange={event => {
          setLevel(Number(event.target.value));
          setStatus('');
        }}>
          <option value={0}>All levels · ranked</option>
          {LEVELS.map((label, i) => <option key={label} value={i + 1}>{label} · practice</option>)}
        </select>
        <button data-testid="bench-run" type="button" aria-label={running ? 'Stop benchmark' : 'Run benchmark'} disabled={!running && !calls}
          onClick={() => {
            if (running) { controller.current?.abort(); setStatus('Stopped'); }
            else void run();
          }}>{running ? '■' : '▶'}</button>
        <small role="status">{running ? status : ready.length + ' ready · up to ' + calls + ' requests'}</small>
      </div>
      {!running && status && <small role="status">{status}</small>}
      {order.length > 0 && <div className="ap-actions">
        <button type="button" data-testid="bench-apply" disabled={running} aria-label="Apply ranked order" onClick={() => {
          pool.prioritize(order.map(item => item.id));
          setStatus('Priority saved. Unranked providers remain at the end.');
        }}>⇅</button>
        <span>Apply ranked order · {order.map(item => provider(item.id).label).join(' → ')}</span>
      </div>}
      <details>
        <summary data-testid="bench-cases">Review {cases.length} tests and scoring</summary>
        <p>90 points for exact plans weighted by level (1–5), 10 for valid JSON objects. Lower median time wins ties. All required cases must pass. Only complete runs across all levels earn a rank. Practice leaves rankings alone.</p>
        {suite.project && <p>Cost points = 15 ÷ (1 + project cost ÷ ${suite.project.budgetUsd}). Estimates cover the project prompts only. Expand Project under a model to see each task. Updating rates recalculates saved results.</p>}
        {LEVELS.map((label, i) => (!level || level === i + 1) && <div key={label}>
          <strong>{label} · ×{i + 1}</strong>
          {suite.cases.map((item, j) => item.level === i + 1 && <div className="ap-case" key={j}>
            <span>#{j + 1} · {item.stage ?? 'Diagnostic'} · {item.prompt}{item.critical && ' · Required'}</span>
            {item.context && <small>{item.context}</small>}
            <code>{JSON.stringify(item.expected)}</code>
          </div>)}
        </div>)}
      </details>
    </section>
  );
}
