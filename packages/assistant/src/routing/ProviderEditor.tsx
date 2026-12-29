import { useEffect, useRef, useState } from 'react';
import { provider, validRoute } from './catalogue';
import type { DevicePool, DeviceRow } from './device';

export function ProviderEditor({ row, pool, close }: { row: DeviceRow; pool: DevicePool; close: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [problem, message] = useState('');
  const [busy, wait] = useState(false);
  const info = provider(row.id);
  useEffect(() => { form.current?.scrollIntoView({ block: 'nearest' }); }, []);
  async function save(remove = false) {
    if (busy || !form.current) return;
    const data = new FormData(form.current);
    const model = String(data.get('model') ?? '').trim();
    const account = String(data.get('account') ?? '').trim();
    const key = String(data.get('secret') ?? '').trim();
    const enabled = data.has('enabled');
    const route = { id: row.id, model, enabled, ...(account && { account }) };
    if (!remove && enabled && !validRoute(route)) return message('Check the model ID and account details.');
    wait(true);
    try {
      if (remove) await pool.remove(row.id);
      else await pool.configure(route, key);
      close();
    } catch {
      message('Check the key and allow browser storage on HTTPS or localhost.');
    } finally {
      wait(false);
    }
  }
  return (
    <form className="ap-editor" ref={form} onSubmit={event => { event.preventDefault(); void save(); }}>
      <header>
        <strong>{info.label}</strong>
        <button type="button" aria-label="Close editor" data-testid="close-editor" onClick={close}>×</button>
      </header>
      <div>{info.terms}</div>
      <div><a href={info.keys} target="_blank" rel="noreferrer">Get key ↗</a> · <a href={info.limits} target="_blank" rel="noreferrer">Check limits ↗</a></div>
      <label>API key<input name="secret" type="password" autoComplete="off" data-testid="provider-secret" required={!row.saved} placeholder={row.saved ? 'Saved · leave blank to keep' : 'Paste your key here'} /></label>
      {row.id === 'cloudflare' && <label>Account ID<input name="account" data-testid="provider-account" defaultValue={row.account} /></label>}
      <label>Model ID<input name="model" data-testid="provider-model" defaultValue={row.model} placeholder="Copy the model ID from the provider" /></label>
      <label><input type="checkbox" name="enabled" data-testid="enable-provider" defaultChecked={row.enabled} /> I verified the price and allowance and permit this provider to receive requests.</label>
      {problem && <div role="alert">{problem}</div>}
      <header>
        <small>Saved on this device</small>
        {row.saved && <button type="button" disabled={busy} data-testid="remove-provider" aria-label="Remove saved key" title="Remove saved key" onClick={() => { if (window.confirm('Remove the saved key for ' + info.label + '?')) void save(true); }}>−</button>}
        <button type="submit" disabled={busy} data-testid="save-provider" aria-label="Save provider" title="Save provider">✓</button>
      </header>
    </form>
  );
}
