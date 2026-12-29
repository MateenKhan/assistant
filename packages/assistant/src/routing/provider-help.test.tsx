import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { IDBFactory } from 'fake-indexeddb';
import { expect, test, vi } from 'vitest';
import { createDevicePool } from './device';
import { provider } from './catalogue';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProviderHelp } from './ProviderHelp';
import { ProviderEditor } from './ProviderEditor';

test.each([
  ['HTTP 401', 'Paste the full key'],
  ['HTTP 403 · model_permission_blocked_project', 'Project limits'],
  ['HTTP 429', 'Wait for the reset'],
  ['HTTP 503', 'outage'],
  ['The test timed out.', 'stable connection'],
  ['Check the key and allow browser storage on HTTPS or localhost.', 'allow site storage'],
])('shows actionable guidance for %s', (problem, expected) => {
  const html = renderToStaticMarkup(<ProviderHelp info={provider('groq')} model="demo" problem={problem} operation="test" />);
  expect(html).toContain(expected);
  expect(html).not.toContain('CORS');
});

test.each(['free', 'paid'] as const)('%s providers have steps before setup and expand them on connection failures', async tier => {
  const pool = await createDevicePool({ tier, vault: { indexedDB: new IDBFactory() } });
  const host = document.createElement('div');
  const root = createRoot(host);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.spyOn(pool, 'discover').mockRejectedValue(new TypeError('network'));
  vi.spyOn(pool, 'testKey').mockResolvedValue('Could not reach the provider.');
  try {
    for (const row of pool.rows()) {
      const info = provider(row.id);
      const configured = { ...row, model: row.model || 'demo', account: 'a'.repeat(32), saved: true };
      act(() => root.render(<ProviderEditor key={row.id} pool={pool} row={configured} close={() => {}} />));
      const guide = () => host.querySelector<HTMLDetailsElement>('details.ap-help');
      expect(guide()?.open, row.id).toBe(false);
      expect(guide()?.querySelector('summary')?.textContent).toContain(info.label);
      expect(guide()?.querySelectorAll('ol li').length).toBeGreaterThanOrEqual(3);
      for (const button of ['load-models', 'test-provider-key']) {
        await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="' + button + '"]')!.click());
        expect(guide()?.open, row.id).toBe(true);
        expect(guide()?.textContent).toContain('CORS');
        expect(guide()?.textContent).toContain('Test key');
        if (row.id === 'zai') expect(guide()?.textContent).toContain('GLM Coding Plan');
        guide()!.open = false;
      }
    }
  } finally {
    act(() => root.unmount());
    HTMLElement.prototype.scrollIntoView = original;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
