import { useMemo, useState } from 'react';
import type { KeyCheck } from '../../../packages/assistant/src/browser/keys/key-check';
import { createKeyVault } from '../../../packages/assistant/src/browser/keys/key-vault';
import { AiSettings } from '../../../packages/assistant/src/chat/settings/AiSettings';
import type { AiSettingsInput, CreditInfo } from '../../../packages/assistant/src/chat/settings/ai-settings-config';
import { ThemeScope } from '../../../packages/assistant/src/theme/ThemeScope';

const CREDITS: CreditInfo = {
  freeToday: { left: 7, of: 20 },
  plan: { left: 340, of: 500 },
  bought: { left: 45 },
  models: [
    { id: 'quick', name: 'Quick', creditsPerMessage: 1 },
    { id: 'careful', name: 'Careful', creditsPerMessage: 4 },
  ],
};

const FAKE_CHECK: Pick<KeyCheck, 'checkSaved'> = {
  checkSaved: async (provider, options) => ({
    provider,
    modelId: options?.modelId ?? 'demo',
    verdict: 'works',
    checkedAt: Date.now(),
    fromCache: false,
  }),
};

export function SettingsSection() {
  const vault = useMemo(() => createKeyVault({ databaseName: 'assistant-demo-settings' }), []);
  const [settings, setSettings] = useState<AiSettingsInput>({ keptForNote: 'Questions are kept for 30 days, then deleted.' });
  return (
    <main className="demo-page" data-testid="settings-page">
      <h1>Assistant settings</h1>
      <ThemeScope data-testid="settings-scope">
        <AiSettings settings={settings} vault={vault} keyCheck={FAKE_CHECK} credits={CREDITS} onChange={setSettings} />
      </ThemeScope>
    </main>
  );
}
