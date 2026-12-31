import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { DevicePool } from './device';

const CodeEditor = lazy(() => import('../files/CodeEditor').then(module => ({ default: module.CodeEditor })));
const NAMES = /^[A-Za-z_][A-Za-z0-9_]*(?=\s*=)/gm;

function formatEnvironment(text: string) {
  return text.split(/\r?\n/).map(line => {
    const trimmed = line.replace(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*/, '$1=');
    const routes = /^(ASSISTANT_(?:PAID_)?ROUTES)='(.*)'\s*$/.exec(trimmed);
    if (!routes) return trimmed;
    try {
      return routes[1] + "='" + JSON.stringify(JSON.parse(routes[2]!)) + "'";
    } catch {
      return line;
    }
  }).join('\n').replace(/\n*$/, '\n');
}

function download(text: string) {
  const link = document.createElement('a');
  link.download = 'assistant.env';
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function EnvironmentExport({ pools, children }: { pools: readonly DevicePool[]; children: ReactNode }) {
  const [draft, setDraft] = useState<string>();
  const [snapshot, setSnapshot] = useState('');
  const revision = JSON.stringify(pools.map(pool => pool.rows().filter(row => row.saved).map(row => [row.id, row.enabled, row.excluded, row.model, row.account, row.keyInfo?.savedAt])));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const count = pools.reduce((total, pool) => total + pool.rows().filter(row => row.saved).length, 0);
  const preview = draft !== undefined;
  const disabled = busy || (!preview && !count);

  async function open(edit: boolean) {
    if (busy) return;
    if (edit && preview) {
      setDraft(undefined);
      setError('');
      return;
    }
    const description = preview ? 'the edited file' : 'all saved keys, including disabled providers' + (pools.length > 1 ? ' across both tabs' : '');
    if (!window.confirm((edit ? 'Show ' : 'Download ') + description + ' in plain text? Keep secrets private and outside source control.')) return;
    setBusy(true);
    setError('');
    try {
      const text = draft ?? (await Promise.all(pools.map(pool => pool.exportEnv(true, pools.length > 1)))).join('\n');
      if (edit) { setSnapshot(revision); setDraft(text); }
      else download(text);
    } catch {
      setError('Export failed. Check the saved keys for unsupported characters or unreadable values. No file was downloaded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        {children}
        <button type="button" disabled={disabled} aria-label="Preview and edit environment" aria-expanded={preview} title="Preview and edit .env" data-testid="edit-env" onClick={() => void open(true)}>✎</button>
        <button type="button" disabled={disabled || (preview && (snapshot !== revision || !draft.trim()))} aria-label="Download environment with keys" title="Download assistant.env" data-testid="export-keys" onClick={() => void open(false)}>⤓</button>
      </header>
      <small>{count} saved {count === 1 ? 'key' : 'keys'}{pools.length > 1 ? ' across both tabs' : ''} · Includes disabled keys. Save new keys before exporting.</small>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <div className="ap-env">
          <header>
            <strong>Plaintext preview</strong>
            <button type="button" aria-label="Close and discard preview" title="Close and discard preview" data-testid="close-env" onClick={() => void open(true)}>×</button>
          </header>
          {snapshot !== revision && <small role="alert">Saved settings changed. Close and reopen the preview to refresh routes and keys before downloading.</small>}
          <small>The download uses this draft. Closing discards edits and leaves stored keys unchanged.</small>
          <Suspense fallback={<small>Opening editor…</small>}>
            <CodeEditor label="assistant.env" value={draft} onChange={setDraft} format={formatEnvironment} highlight={NAMES} />
          </Suspense>
          <small>Find and replace (Ctrl+F) · Format (Alt+Shift+F) · Undo (Ctrl+Z)</small>
        </div>
      )}
    </>
  );
}
