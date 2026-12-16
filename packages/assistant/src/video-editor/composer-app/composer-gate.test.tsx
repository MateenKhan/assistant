import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { installEditorHost } from '../cutting-room/host/current';
import { OPEN_PLAN } from '../cutting-room/host/plan';
import { ComposerGate } from './ComposerGate';

const ZELVA_LINK = 'https://zelva.jugaaadi.com/app/video-editor/project?from=assistant-library';
const HIDDEN_WORDS = 'Not in the open-source version.';

let host: HTMLDivElement;
let root: Root;

const find = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function showGate(overrides: Partial<VideoEditorHost> = {}): void {
  installEditorHost({ name: 'test', ...overrides });
  act(() =>
    root.render(
      <ComposerGate>
        <div data-testid="groove-pad" />
      </ComposerGate>,
    ),
  );
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the standalone music composer follows the music maker gate', () => {
  it('locks the groove pad on the default plan and shows the words with the plain link', () => {
    showGate();
    expect(find('groove-pad')).toBeNull();
    expect(must('composer-pads-locked-spot').dataset.locked).toBe('true');
    expect(must('composer-pads-locked-open').getAttribute('aria-disabled')).toBe('true');
    expect(must('composer-pads-locked-words-link').getAttribute('href')).toBe(ZELVA_LINK);
  });

  it('opens a card with the link when the locked groove pad takes keyboard focus, and Escape closes it', () => {
    showGate();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    act(() => must('composer-pads-locked-open').focus());
    const tip = document.querySelector<HTMLElement>('[role="tooltip"]');
    expect(tip?.querySelector('a')?.getAttribute('href')).toBe(ZELVA_LINK);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('keeps the words and drops the link when the host hides it', () => {
    showGate({ lockedLink: { show: false } });
    expect(find('composer-pads-locked-words-link')).toBeNull();
    expect(must('composer-pads-locked-words').textContent).toContain(HIDDEN_WORDS);
  });

  it('opens the groove pad with the open plan', () => {
    showGate({ plan: OPEN_PLAN, account: OPEN_PLAN });
    expect(find('groove-pad')).not.toBeNull();
    expect(find('composer-pads-locked')).toBeNull();
  });
});
