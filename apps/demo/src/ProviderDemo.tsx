import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createDevicePool, type DevicePool } from '@jugaaadi/assistant/routing/device';
import { ProviderSettings, type Suite } from '@jugaaadi/assistant/routing/settings';
import '@jugaaadi/assistant/styles.css';

function ProviderDemo({ pools, suite }: { pools: DevicePool[]; suite?: Suite }) {
  const [index, select] = useState(0);
  const pool = pools[index]!;
  const [answer, show] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(prompt: string) {
    if (busy || !prompt.trim()) return;
    setBusy(true);
    show('');
    try {
      for await (const event of pool.transport().send([{ role: 'user', content: prompt }])) {
        if (event.type === 'text') show(previous => previous + event.delta);
        if (event.type === 'error') show('Could not complete request. Check the enabled models and browser access. ' + event.code);
      }
    } catch {
      show('Could not send this request.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="assistant-root" data-assistant-theme="light">
      <nav aria-label="Provider billing">
        {pools.map((item, i) => <label key={item.tier}>
          <input type="radio" name="tier" data-testid={'tier-' + item.tier} checked={index === i} disabled={busy}
            onChange={() => { select(i); show(''); }} />
          {i ? 'Paid API' : 'Free & trials'} · {item.rows().length}
        </label>)}
      </nav>
      <ProviderSettings key={pool.tier} pool={pool} exportPools={pools} suite={suite} />
      <form onSubmit={event => {
        event.preventDefault();
        void send(String(new FormData(event.currentTarget).get('message') ?? ''));
      }}>
        <input data-testid="trial-message" required name="message" placeholder="Try a prompt with the next provider" aria-label="Trial message" />
        <button data-testid="trial-send" type="submit" disabled={busy} aria-label="Send trial message">↑</button>
      </form>
      <output>{busy ? 'Sending…' : answer}</output>
    </main>
  );
}

const root = createRoot(document.getElementById('root')!);
const config = fetch('/.tmp/benchmark.json', { cache: 'no-store' })
  .then(response => response.json() as Promise<Suite>).catch(() => undefined);
void Promise.all([Promise.all([createDevicePool(), createDevicePool({ tier: 'paid' })]), config])
  .then(([pools, suite]) => root.render(<ProviderDemo pools={pools} suite={suite} />)).catch(() => {
  root.render(<p>Allow storage and open this page on localhost or HTTPS.</p>);
});
