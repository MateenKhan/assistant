import { ProviderHelp } from './ProviderHelp';
import { DEFAULT_KEY_CHECK_SETTINGS } from '../browser/keys/key-check';
import { SavedKey } from './SavedKey';
import { useEffect, useRef, useState } from 'react';
import { ModelListError, type ModelChoice } from './model-list';
import { ModelDetails } from './ModelDetails';
import { provider, validRoute } from './catalogue';
import type { DevicePool, DeviceRow } from './device';

export function ProviderEditor({ row, pool, close }: { row: DeviceRow; pool: DevicePool; close: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [operation, setOperation] = useState<'list' | 'test' | 'save'>('save');
  const [problem, message] = useState('');
  const [busy, wait] = useState(false);
  const [model, choose] = useState(row.model);
  const [choices, setChoices] = useState<ModelChoice[]>([]);
  const [enabled, setEnabled] = useState(row.enabled);
  const [manual, setManual] = useState(false);
  const [budget, setBudget] = useState<string>();
  const [testStatus, setTestStatus] = useState('');
  const [lookup, setLookup] = useState('');
  const request = useRef<AbortController | null>(null);
  const info = provider(row.id);
  useEffect(() => { form.current?.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => () => request.current?.abort(), []);

  function resetLookup() {
    request.current?.abort();
    request.current = null;
    setTestStatus('');
    setEnabled(false);
    setBudget(undefined);
    setChoices([]);
    setLookup('');
    message('');
  }

  async function testKey() {
    if (!form.current || busy) return;
    setOperation('test');
    const data = new FormData(form.current);
    const key = String(data.get('secret') ?? '').trim();
    const account = String(data.get('account') ?? '').trim();
    const route = { id: row.id, model: model.trim(), ...(account && { account }) };
    setTestStatus('');
    if (!key && !row.saved) return message('Enter an API key first.');
    if (!validRoute(route)) return message('Choose a model and check the account details.');
    const control = new AbortController();
    request.current = control;
    const timeout = setTimeout(() => control.abort(), DEFAULT_KEY_CHECK_SETTINGS.timeoutMs);
    const start = performance.now();
    message('');
    wait(true);
    setTestStatus('Testing ' + route.model + '…');
    try {
      const error = await pool.testKey(route, key, control.signal);
      if (request.current !== control) return;
      if (error) {
        message(error);
        setTestStatus('');
      } else {
        const ms = Math.round(performance.now() - start);
        setTestStatus((key ? 'Entered key' : 'Saved key') + ' verified · ' + route.model + ' replied in ' + ms + ' ms');
      }
    } catch {
      setTestStatus('');
      message('Unable to test this key. Check the provider settings.');
    } finally {
      clearTimeout(timeout);
      if (request.current === control) {
        request.current = null;
        wait(false);
      }
    }
  }

  async function discover() {
    if (!form.current || busy) return;
    setOperation('list');
    const data = new FormData(form.current);
    const key = String(data.get('secret') ?? '').trim();
    const account = String(data.get('account') ?? '').trim();
    const control = new AbortController();
    request.current = control;
    const timeout = setTimeout(() => control.abort(), 12000);
    message('');
    setBudget(undefined);
    setChoices([]);
    setTestStatus('');
    setLookup('Retrieving details…');
    wait(true);
    try {
      const { choices: items, account: summary } = await pool.discover(row.id, key, account, control.signal);
      if (request.current !== control) return;
      setChoices(items);
      setBudget(summary);
      setManual(!items.length);
      setLookup(items.length ? items.length + ' models found. Confirm the price and limits for your account.' : '');
      if (!items.length) message('No compatible models returned. Enter the ID manually.');
    } catch (error) {
      if (request.current !== control) return;
      setManual(true);
      setLookup('');
      message(error instanceof ModelListError ? error.message : control.signal.aborted
        ? 'The provider took longer than 12 seconds. Retry or enter the model ID manually.'
        : 'Could not reach the model list. Check your connection. If the provider blocks browser access, enter the ID manually.');
    } finally {
      clearTimeout(timeout);
      if (request.current === control) {
        request.current = null;
        wait(false);
      }
    }
  }

  async function save(remove = false) {
    if (busy || !form.current) return;
    setOperation('save');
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
    <form className="ap-editor" ref={form} onChange={() => { setTestStatus(''); message(''); }} onSubmit={event => { event.preventDefault(); void save(); }}>
      <header>
        <strong>{info.label}</strong>
        <button type="button" aria-label="Close editor" data-testid="close-editor" onClick={close}>×</button>
      </header>
      <div>{info.terms}</div>
      {row.excluded && <small>Excluded from routing while the free-tier filter is on. Retrieve details and Test key still contact this provider directly.</small>}
      <div><a href={info.keys} target="_blank" rel="noreferrer">Get key ↗</a> · <a href={info.limits} target="_blank" rel="noreferrer">Check limits ↗</a></div>
      <SavedKey row={row} />
      <label>API key<input name="secret" type="password" autoComplete="off" data-testid="provider-secret" readOnly={busy} onChange={resetLookup} required={!row.saved} placeholder={row.saved ? 'Saved · leave blank to keep' : 'Paste your key here'} /></label>
      <small>Save encrypts this key in your browser. Looking up models, testing or sending a prompt uses the key directly with {info.label}.</small>
      {row.id === 'cloudflare' && <label>Account ID<input name="account" data-testid="provider-account" readOnly={busy} onChange={resetLookup} defaultValue={row.account} /></label>}
      <div className="ap-model">
        <header>
          <strong>Model</strong>
          <button type="button" className="ap-retrieve" data-testid="load-models" disabled={busy} onClick={() => void discover()}>↻ Retrieve details</button>
        </header>
        {choices.length && !manual ? (
          <select name="model" data-testid="provider-model" aria-label="Model" value={model} disabled={busy}
            onChange={event => {
              if (event.target.value === '*') setManual(true);
              else { choose(event.target.value); setEnabled(false); }
            }}>
            {!model && <option value="">Choose a model</option>}
            {model && !choices.some(item => item.id === model) && <option value={model}>{model} · not listed</option>}
            {choices.map(item => <option key={item.id} value={item.id}>{item.label === item.id ? item.id : item.label + ' · ' + item.id}</option>)}
            <option value="*">Enter a model ID manually…</option>
          </select>
        ) : <input name="model" aria-label="Model ID" data-testid="provider-model" readOnly={busy} value={model} onChange={event => { choose(event.target.value); setEnabled(false); setManual(true); }} placeholder="Retrieve details or enter an ID" />}
        <small role="status">{lookup || 'Use the key to list models without sending a chat prompt.'}</small>
        {choices.length > 0 && <ModelDetails id={row.id} choice={choices.find(item => item.id === model)} budget={budget} />}
      </div>
      <label><input type="checkbox" name="enabled" data-testid="enable-provider" checked={enabled} onChange={event => setEnabled(event.target.checked)} disabled={busy} /> I've checked the price and usage limits. Allow this provider to receive requests.</label>
      <header>
        <small>Send one “reply OK” request to this model only. It may use credits. No changes are saved.</small>
        <button type="button" className="ap-retrieve" disabled={busy} data-testid="test-provider-key" onClick={() => void testKey()}>Test key</button>
      </header>
      {testStatus && <div role="status" data-testid="provider-test-result">{testStatus}</div>}
      {problem && <div role="alert">{problem}</div>}
      <ProviderHelp info={info} model={model} problem={problem} operation={operation} />
      <header>
        <small>{row.saved ? 'Check the provider’s key page for the issue date.' : 'Save to include this key in downloads, even when disabled.'}</small>
        {row.saved && <button type="button" disabled={busy} data-testid="remove-provider" aria-label="Remove saved key" title="Remove saved key" onClick={() => { if (window.confirm('Remove the saved key for ' + info.label + '?')) void save(true); }}>−</button>}
        <button type="submit" disabled={busy} data-testid="save-provider" aria-label="Save provider" title="Save provider" className="ap-retrieve">✓ Save</button>
      </header>
    </form>
  );
}
