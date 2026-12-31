import { FEEDBACK_URL } from './home-content';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createDevicePool } from '@jugaaadi/assistant/routing/device';
import { PAID_PROVIDERS, PROVIDERS } from '@jugaaadi/assistant/routing';
import { ProviderSettings, type Suite } from '@jugaaadi/assistant/routing/settings';
import '@jugaaadi/assistant/styles.css';

async function playgroundPool(tier: 'free' | 'paid') {
  let result = '';
  const entries = tier === 'free' ? PROVIDERS : PAID_PROVIDERS;
  const pool = await createDevicePool({
    tier, defaultFreeOnly: true,
    onRoute: route => {
      const label = entries.find(item => item.id === route.id)?.label ?? route.id;
      result = label + ' · ' + route.model;
    },
  });
  return { ...pool, clearResult: () => { result = ''; }, result: () => result };
}

function ProviderDemo({ pools, suite }: { pools: Awaited<ReturnType<typeof playgroundPool>>[]; suite?: Suite }) {
  const [index, select] = useState(0);
  const pool = pools[index]!;
  const [answer, show] = useState('');
  const [busy, setBusy] = useState(false);
  const [served, setServed] = useState('');
  async function send(prompt: string) {
    if (busy || !prompt.trim()) return;
    setServed('');
    pool.clearResult();
    if (!pool.router.next()) {
      const retry = pool.router.nextTime();
      show(retry ? 'No provider ready. Try again ' + new Date(retry).toLocaleString() : 'No provider ready. Check your enabled keys, filters and limits.');
      return;
    }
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
      setServed(pool.result());
      setBusy(false);
    }
  }
  return (
    <main className="assistant-root" data-assistant-theme="light">
      <a href="/#playground" data-testid="providers-back">← Assistant demos</a>{' · '}
      <a href={FEEDBACK_URL + 'providers'} data-testid="providers-feedback">Send feedback</a>
      <h1>Provider playground</h1>
      <p><a href="/settings/" data-testid="provider-settings">Browse all settings</a> · <a href="/settings/#device">How guest devices are recognised</a></p>
      <aside className="key-privacy" aria-label="Key privacy">
        <strong>🔒 Saved keys are encrypted in this browser</strong>
        <p>This playground never sends your keys to Zelva or Jugaaadi servers. Your browser sends each key directly to its AI provider when you look up models, test a key or make a request.</p>
        <details>
          <summary>Use your keys safely on your website</summary>
          <p>Use a trusted browser and restricted keys. Scripts on this site or someone with access to this browser could use them. Clear saved keys when you finish on a shared device.</p>
          <p>Saving here does not configure another website. For your own site, use the pencil to review the export and download <code>assistant.env</code>. It can contain all saved keys in plain text, even disabled ones. Keep only the keys you need in your server’s secret settings. Never put them in public code.</p>
          <a href="https://github.com/MateenKhan/assistant/blob/main/docs/provider-routing.md#shared-server" target="_blank" rel="noreferrer">Connect your website’s server ↗</a>
        </details>
      </aside>
      <ol>
        <li>Open ⚙ next to a provider and select <b>Get key</b>.</li>
        <li>Paste the key, select <b>Retrieve details</b> and choose a model.</li>
        <li>Check its price, limits and data terms. Allow requests and select <b>Save</b>.</li>
      </ol>
      <p>Repeat for a backup. A fallback can share your prompt with another enabled provider. Some providers block browser requests.</p>
      <nav aria-label="Provider billing">
        {pools.map((item, i) => <label key={item.tier}>
          <input type="radio" name="tier" data-testid={'tier-' + item.tier} checked={index === i} disabled={busy}
            onChange={() => { select(i); show(''); setServed(''); }} />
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
      {served && <p data-testid="served-by">Provider used · {served}</p>}
      <output>{busy ? 'Sending…' : answer}</output>
    </main>
  );
}

const root = createRoot(document.getElementById('root')!);
const config = import.meta.env.DEV
  ? fetch('/.tmp/benchmark.json', { cache: 'no-store' })
      .then(response => response.json() as Promise<Suite>).catch(() => undefined)
  : undefined;
void Promise.all([Promise.all([playgroundPool('free'), playgroundPool('paid')]), config])
  .then(([pools, suite]) => root.render(<ProviderDemo pools={pools} suite={suite} />)).catch(() => {
    root.render(<main role="alert">Could not open the encrypted key store. Use HTTPS or localhost, allow site storage and reload.</main>);
  });
