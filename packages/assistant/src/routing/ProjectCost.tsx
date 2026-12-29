import type { ModelPrice } from '../token-cost';
import { provider, type Route } from './catalogue';
import type { DevicePool } from './device';
import { costReport } from './project-cost';
import type { Outcome, Suite } from './benchmark';

function priceKey(pool: DevicePool, row: Route) {
  return pool.name + '.price.' + row.id + '/' + row.model;
}

export function rates(pool: DevicePool, row: Route): ModelPrice | undefined {
  const raw = pool.storage.getItem(priceKey(pool, row));
  return raw ? JSON.parse(raw) : undefined;
}

function money(value: number | undefined) {
  if (value === undefined) return 'Unknown';
  if (value === 0) return '$0';
  return value < 0.00000001 ? '<$0.00000001' : '$' + Number(value.toFixed(8));
}

const FIELDS = [
  ['in', 'Input'], ['out', 'Output'], ['cacheRead', 'Cache read'], ['cacheWrite', 'Cache write'],
] as const;

export function RateEditor({ pool, row }: { pool: DevicePool; row: Route }) {
  const price = rates(pool, row);
  const info = provider(row.id);
  return (
    <details className="ap-rates">
      <summary data-testid={'rates-' + row.id}>{price ? '$' + price.in + ' in · $' + price.out + ' out / 1M' : 'Set token prices'}</summary>
      <form onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const entry = Object.fromEntries(FIELDS.flatMap(([key]) => values.get(key) ? [[key, Number(values.get(key))]] : []));
        pool.storage.setItem(priceKey(pool, row), JSON.stringify(entry));
        event.currentTarget.closest('details')!.open = false;
        pool.router.refresh();
      }}>
        <small>USD per million tokens · <a target="_blank" rel="noreferrer" href={info.limits}>Check rates ↗</a></small>
        <small>Use 0 only for confirmed free usage. Blank cache rates use the input price.</small>
        <div>{FIELDS.map(([key, label]) => <label key={key}>{label}
          <input required={key === 'in' || key === 'out'} data-testid={'rate-' + key} type="number" min="0" step="any"
            name={key} defaultValue={price?.[key]} />
        </label>)}</div>
        <button type="submit" aria-label="Save rates" data-testid="save-rates">✓</button>
      </form>
    </details>
  );
}

export function ProjectCost({ pool, row, suite, outcomes }: { pool: DevicePool; row: Route; suite: Suite; outcomes: Outcome[] }) {
  const cost = costReport(suite, outcomes, rates(pool, row));
  return (
    <details className="ap-score">
      <summary data-testid={'cost-' + row.id}>Project · {cost.passed === cost.count ? money(cost.project) : 'Incomplete'} · {cost.passed}/{cost.count}</summary>
      <small>Diagnostics · {money(cost.diagnostics)} · All tests · {money(cost.total)}</small>
      {cost.stages.map(stage => <details key={stage.stage}>
        <summary>{stage.stage} · {money(stage.cost)}</summary>
        {stage.tasks.map(task => <div key={task.index} className="ap-case">
          <small>#{task.index + 1} · {task.prompt}</small>
          <small>{task.outcome ? task.outcome.pass ? 'Passed' : 'Failed' : 'Skipped'} · {task.outcome?.usage?.in ?? '?'} in · {task.outcome?.usage?.out ?? '?'} out</small>
          <strong>{money(task.cost)}</strong>
        </div>)}
      </details>)}
      <small>Estimated model charges at saved rates. Missing usage or rates give an unknown amount. A failed task still consumes tokens.</small>
    </details>
  );
}
