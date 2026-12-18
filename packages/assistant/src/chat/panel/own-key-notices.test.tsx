import { IDBFactory } from 'fake-indexeddb';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createKeyVault } from '../../browser/keys/key-vault';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { ChatErrorCode } from '../../chat-events';
import type { AiSettingsProps } from '../settings/AiSettings';
import { AssistantPanel } from './AssistantPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function transportFailingWith(code: ChatErrorCode): ChatTransport {
  return {
    async *send() {
      yield { type: 'error', code };
    },
  };
}

function aiSettings(): AiSettingsProps {
  return {
    vault: createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'notice-test' }),
    keyCheck: { checkSaved: async () => null },
    onChange: () => undefined,
  };
}

function find(id: string): HTMLElement | null {
  return host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

async function send(text: string): Promise<void> {
  const field = must('assistant-panel-composer-input') as HTMLTextAreaElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => {
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function mount(code: ChatErrorCode, settings?: AiSettingsProps): void {
  act(() => {
    root.render(<AssistantPanel transport={transportFailingWith(code)} renderMessages={() => null} aiSettings={settings} />);
  });
}

describe('notices for people who bring their own key', () => {
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('asks for a key, not for the site owner, when none is saved', async () => {
    mount('no_key', aiSettings());
    await send('How do I add a shelf?');
    expect(must('assistant-panel-notice').dataset.state).toBe('noKey');
    expect(must('assistant-panel-notice-title').textContent).toBe('Add your own AI key');
    expect(must('assistant-panel-notice-body').textContent).not.toContain('site owner');
  });

  it('offers a key for a written answer after showing a help card, with no retry', async () => {
    mount('cards_only', aiSettings());
    await send('How do I add a shelf?');
    expect(must('assistant-panel-notice').dataset.state).toBe('cardsOnly');
    expect(must('assistant-panel-notice-title').textContent).toBe('Want a written answer?');
    expect(find('assistant-panel-notice-openSettings')).not.toBeNull();
    expect(find('assistant-panel-notice-retry')).toBeNull();
  });

  it('says the key was refused instead of asking to sign in', async () => {
    mount('key_refused', aiSettings());
    await send('How do I add a shelf?');
    expect(must('assistant-panel-notice').dataset.state).toBe('keyRefused');
    expect(must('assistant-panel-notice-title').textContent).toBe('Your AI key was refused');
    expect(find('assistant-panel-notice-signIn')).toBeNull();
  });

  it('opens the AI settings from the notice', async () => {
    mount('no_key', aiSettings());
    await send('How do I add a shelf?');
    expect(find('assistant-panel-sheet')).toBeNull();
    act(() => must('assistant-panel-notice-openSettings').click());
    expect(find('assistant-panel-sheet')).not.toBeNull();
  });

  it('leaves out the settings button when the panel has no settings to open', async () => {
    mount('no_key');
    await send('How do I add a shelf?');
    expect(must('assistant-panel-notice').dataset.state).toBe('noKey');
    expect(find('assistant-panel-notice-openSettings')).toBeNull();
  });

  it('still tells a site without a model that it is not set up', async () => {
    mount('not_configured', aiSettings());
    await send('How do I add a shelf?');
    expect(must('assistant-panel-notice').dataset.state).toBe('notConfigured');
  });
});
