import { EnvironmentExport } from './EnvironmentExport';
import { SavedKey } from './SavedKey';
import { BenchmarkPanel, Score } from './BenchmarkPanel';
import type { Suite } from './benchmark';
import { ListTable, type ColumnDef } from '@jugaaadi/table/list';
import '@jugaaadi/table/list.css';
import { useEffect, useMemo, useReducer, useState, type PointerEvent } from 'react';
import { provider, type ProviderId } from './catalogue';
import type { DevicePool, DeviceRow } from './device';
import { ProviderEditor } from './ProviderEditor';
import './routing.css';

function handleDrop(event: PointerEvent, pool: DevicePool, id: ProviderId) {
  const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-route-id]');
  const target = pool.rows().find(row => row.id === hit?.dataset.routeId);
  if (target) pool.move(id, target.id);
}

function ProviderLine({ pool, row, index, edit, suite }: {
  suite?: Suite;
  pool: DevicePool;
  row: DeviceRow;
  index: number;
  edit: (row: DeviceRow) => void;
}) {
  const info = provider(row.id);
  const health = pool.router.status(row.id);
  const next = pool.router.next()?.id === row.id;
  const reason = health.reason === 'credentials' ? 'Check key or model' : health.reason?.replace('_', ' ');
  const status = !row.saved ? 'No key' : !row.enabled ? 'Off' : row.excluded ? 'Excluded' : reason ?? (health.busy ? 'In use' : next ? 'Next' : 'Ready');
  const label = 'Configure ' + info.label;
  return (
    <div className="ap-row" data-route-id={row.id} data-next={next}>
      <button
        type="button"
        data-testid={'priority-' + row.id}
        className="ap-grip"
        aria-label={'Move ' + info.label + ' with drag or arrow keys'}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.dataset.drag = 'true';
        }}
        onLostPointerCapture={event => { delete event.currentTarget.dataset.drag; }}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const y = event.clientY;
          if (y < 44 || y > window.innerHeight - 44) window.scrollBy(0, y < 44 ? -22 : 22);
        }}
        onPointerUp={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) handleDrop(event, pool, row.id);
        }}
        onKeyDown={event => {
          const direction = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
          if (!direction) return;
          event.preventDefault();
          const target = pool.rows()[index + direction];
          if (target) pool.move(row.id, target.id);
        }}
      >⠿</button>
      <span>{index + 1}</span>
      <div className="ap-name">
        <strong>{info.label}</strong>
        <small>{row.model || 'Select model'} · {info.access}</small>
        <SavedKey row={row} />
        {suite && <Score pool={pool} suite={suite} row={row} />}
      </div>
      <span className="ap-status">
        {status}
        {health.reason === 'quota' && !health.until && <small>Check your allowance, then save again to retry.</small>}
        {health.until && <small>Retry {new Date(health.until).toLocaleString()}</small>}
        {row.saved && health.limits?.map(item => (
          <small key={item.label}>
            {item.remaining}{item.limit ? '/' + item.limit : ''} {item.label} left
            {item.resetsAt && ' · resets ' + new Date(item.resetsAt).toLocaleTimeString()}
          </small>
        ))}
      </span>
      <button type="button" data-testid={'configure-' + row.id} onClick={() => edit(row)} aria-label={label} title={label}>⚙</button>
    </div>
  );
}

export function ProviderSettings({ pool, suite, exportPools, theme = 'light' }: { exportPools?: readonly DevicePool[]; suite?: Suite; pool: DevicePool; theme?: 'light' | 'dark' }) {
  const [, update] = useReducer(count => count + 1, 0);
  const [editing, edit] = useState<DeviceRow>();
  useEffect(() => {
    const stops = (exportPools ?? [pool]).map(entry => entry.subscribe(update));
    return () => stops.forEach(stop => stop());
  }, [pool, exportPools]);
  const columns = useMemo<ColumnDef<DeviceRow>[]>(() => [{
    id: 'route',
    header: 'Priority',
    enableSorting: false,
    enableColumnFilter: false,
    enableResizing: false,
    meta: { wrap: true },
    cell: ({ row }) => <ProviderLine row={row.original} index={row.index} pool={pool} edit={edit} suite={suite} />,
  }], [pool, suite]);
  const next = pool.router.next();
  const retry = pool.router.nextTime();
  const rows = pool.rows();
  const order = pool.routes().map(row => provider(row.id).label);
  const [storageError, setStorageError] = useState(false);
  return (
    <section className="assistant-root ap-pool" data-assistant-theme={theme} aria-label="AI providers">
      <EnvironmentExport pools={exportPools ?? [pool]}>
        <div><h2>AI providers</h2><small aria-live="polite">{next ? 'Next · ' + provider(next.id).label : retry ? 'Next retry ' + new Date(retry).toLocaleString() : 'No provider ready'}</small></div>
      </EnvironmentExport>
      <div className="ap-order">
        {pool.tier === 'free' && <>
          <label><input type="checkbox" checked={pool.freeOnly()} data-testid="free-only" onChange={event => {
            try {
              pool.setFreeOnly(event.target.checked);
              setStorageError(false);
            } catch {
              setStorageError(true);
            }
          }} /> Route only to providers with a free tier</label>
          <small>{pool.freeOnly() ? 'Trial and development accounts are excluded.' : 'Enabled trials and development accounts can receive prompts.'}
            {' '}Verify prices and set spending limits. Your provider can still charge you.</small>
          {storageError && <small role="alert">Could not save this choice. Allow browser storage and try again.</small>}
        </>}
        <strong>Priority</strong> · {order.length ? order.join(' → ') : 'No providers enabled'}
        <small>{order.length < 2 ? 'Enable two providers for automatic fallback.' : 'When a provider hits a limit before replying, the next available provider may receive the same request.'}
          {' '}Drag or use the arrow keys to reorder.{pool.tier === 'free' && ' Fallback never switches to the Paid API tab.'}</small>
      </div>
      {suite && <BenchmarkPanel pool={pool} suite={suite} />}
      {editing && <ProviderEditor key={editing.id} row={rows.find(row => row.id === editing.id) ?? editing} pool={pool} close={() => edit(undefined)} />}
      <ListTable
        columns={columns}
        data={rows}
        getRowId={row => row.id}
        pageSize={rows.length}
        hideToolbar
        hidePagination
        exportFileName={false}
        theme={theme}
        caption="Provider priority"
      />
    </section>
  );
}
