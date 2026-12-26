import { IDBFactory } from 'fake-indexeddb';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KeyCheck, KeyVerdict } from '../../browser/keys/key-check';
import { createKeyVault, type KeyVault } from '../../browser/keys/key-vault';
import { VOICE_PRIVACY_NOTE } from '../../voice/voice-settings';
import { AI_SETTINGS_DEFAULTS, type AiSettingsInput, type CreditInfo } from './ai-settings-config';
import { AiSettings } from './AiSettings';

const PLANTED = 'planted-settings-value-Z9q4';
const LAST_FOUR = PLANTED.slice(-4);

let host: HTMLDivElement;
let root: Root;
let vault: KeyVault;

function by(id: string): HTMLElement | null {
  return host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function must(id: string): HTMLElement {
  const element = by(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

async function settle(): Promise<void> {
  for (let round = 0; round < 6; round += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
}

async function press(id: string): Promise<void> {
  await act(async () => {
    must(id).click();
  });
  await settle();
}

function fakeCheck(verdict: KeyVerdict): Pick<KeyCheck, 'checkSaved'> {
  return {
    checkSaved: async (provider) => ({ provider, modelId: 'm', verdict, checkedAt: 0, fromCache: false }),
  };
}

async function show(options: { settings?: AiSettingsInput; credits?: CreditInfo; verdict?: KeyVerdict } = {}): Promise<void> {
  await act(async () => {
    root.render(
      <AiSettings
        settings={options.settings}
        vault={vault}
        keyCheck={fakeCheck(options.verdict ?? 'works')}
        credits={options.credits}
        onChange={() => undefined}
      />,
    );
  });
  await settle();
}

async function addKey(provider: string, value: string): Promise<void> {
  await press(`ai-settings-keys-${provider}-add`);
  const field = must(`ai-settings-keys-${provider}-field`) as HTMLInputElement;
  field.value = value;
  await press(`ai-settings-keys-${provider}-save`);
}

function everyAttributeAndText(): string {
  const parts: string[] = [host.textContent ?? ''];
  for (const element of host.querySelectorAll('*')) {
    for (const attribute of element.getAttributeNames()) parts.push(element.getAttribute(attribute) ?? '');
    if (element instanceof HTMLInputElement) parts.push(element.value);
  }
  return parts.join('\n');
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'settings-test' });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('AiSettings own keys', () => {
  it('adding a key stores it and shows only the last four', async () => {
    await show();
    await addKey('openai', PLANTED);
    expect(await vault.readKey('openai')).toBe(PLANTED);
    expect(must('ai-settings-keys-openai-masked').textContent).toBe(`••••${LAST_FOUR}`);
    expect(by('ai-settings-keys-openai-field')).toBeNull();
  });

  it('never puts the full key in the DOM text, attributes or a thrown error', async () => {
    const errors: unknown[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(...args));
    await show();
    await addKey('google', PLANTED);
    await press('ai-settings-keys-google-check');
    await press('ai-settings-keys-google-replace');
    (must('ai-settings-keys-google-field') as HTMLInputElement).value = `${PLANTED} space`;
    await press('ai-settings-keys-google-save');
    expect(must('ai-settings-keys-google-problem').textContent).not.toBe('');
    const all = everyAttributeAndText();
    expect(all).toContain(LAST_FOUR);
    expect(all).not.toContain(PLANTED);
    expect(errors.map(String).join('\n')).not.toContain(PLANTED);
    spy.mockRestore();
  });

  it.each<[KeyVerdict, string]>([
    ['works', 'Works'],
    ['quota', 'Quota used up'],
    ['auth', 'Wrong key'],
    ['blocked', 'Blocked by the provider for browsers'],
    ['failed', 'Check failed, try again'],
  ])('check shows the %s verdict in words', async (verdict, words) => {
    await vault.setKey('anthropic', PLANTED);
    await show({ verdict });
    await press('ai-settings-keys-anthropic-check');
    const shown = must('ai-settings-keys-anthropic-verdict');
    expect(shown.textContent).toBe(words);
    expect(shown.dataset.verdict).toBe(verdict);
    expect(AI_SETTINGS_DEFAULTS.verdictWords[verdict]).toBe(words);
  });

  it('remove asks in place, keeps the key on keep, and deletes it on confirm', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    await vault.setKey('deepseek', PLANTED);
    await show();
    await press('ai-settings-keys-deepseek-remove');
    expect(must('ai-settings-keys-deepseek-ask').textContent).toBe('Remove the DeepSeek key?');
    await press('ai-settings-keys-deepseek-keep');
    expect(await vault.hasKey('deepseek')).toBe(true);
    await press('ai-settings-keys-deepseek-remove');
    await press('ai-settings-keys-deepseek-confirm');
    expect(await vault.hasKey('deepseek')).toBe(false);
    expect(by('ai-settings-keys-deepseek-masked')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('allowOwnKey false hides the key rows and the own-key choice', async () => {
    await show({ settings: { allowOwnKey: false } });
    expect(by('ai-settings-keys')).toBeNull();
    expect(host.querySelectorAll('[data-provider]')).toHaveLength(0);
    expect(by('ai-settings-pay-own-key')).toBeNull();
    expect(by('ai-settings-pay-credits')).not.toBeNull();
  });

  it('shows one row per provider in the providers setting', async () => {
    await show({ settings: { providers: ['openai', 'google'] } });
    const rows = [...host.querySelectorAll<HTMLElement>('[data-provider]')].map((row) => row.dataset.provider);
    expect(rows).toEqual(['openai', 'google']);
  });
});

describe('AiSettings sections', () => {
  it('shows all of them unless the app names the ones it wants', async () => {
    await show({ settings: { allowCredits: false } });
    for (const part of ['pay-own-key', 'keys', 'voice', 'search', 'note']) expect(by(`ai-settings-${part}`)).not.toBeNull();
    await show({ settings: { allowCredits: false, sections: ['keys'] } });
    for (const part of ['keys', 'note']) expect(by(`ai-settings-${part}`)).not.toBeNull();
    for (const part of ['pay-own-key', 'voice', 'search']) expect(by(`ai-settings-${part}`)).toBeNull();
  });
});

describe('AiSettings credits', () => {
  it('shows the host meter numbers exactly', async () => {
    await show({
      credits: {
        freeToday: { left: 7, of: 20 },
        plan: { left: 1234, of: 5000 },
        bought: { left: 45 },
        models: [{ id: 'fast', name: 'Fast', creditsPerMessage: 1 }],
      },
    });
    expect(must('ai-settings-credits-freeToday-text').textContent).toBe('7 of 20 left');
    expect(must('ai-settings-credits-plan-text').textContent).toBe('1234 of 5000 left');
    expect(must('ai-settings-credits-bought-text').textContent).toBe('45 left');
    expect((must('ai-settings-credits-model-input') as HTMLInputElement).value).toBe('Fast, 1 credit a message');
  });

  it('leaves out a meter the host does not supply and hides credits when not allowed', async () => {
    await show({ credits: { plan: { left: 3, of: 10 } } });
    expect(by('ai-settings-credits-freeToday')).toBeNull();
    expect(by('ai-settings-credits-plan')).not.toBeNull();
    await show({ settings: { allowCredits: false } });
    expect(by('ai-settings-credits')).toBeNull();
    expect(by('ai-settings-pay-credits')).toBeNull();
  });

  it('shows the voice privacy note, search on by default, and the host retention wording', async () => {
    await show({ settings: { keptForNote: 'Questions are kept for 30 days.' } });
    expect(must('ai-settings-voice-privacy').textContent).toBe(VOICE_PRIVACY_NOTE);
    expect(must('ai-settings-search-fallback').getAttribute('aria-checked')).toBe('true');
    expect(must('ai-settings-kept-for').textContent).toBe('Questions are kept for 30 days.');
    expect(must('ai-settings-note').textContent).toContain('encrypted in this browser');
  });
});
