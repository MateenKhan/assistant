import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from '../../chat-events';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import type { SearchEntry } from '../../search/search-entry';
import { AssistantPanel } from '../panel/AssistantPanel';
import type { PanelSearch } from './use-panel-search';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ENTRIES: readonly SearchEntry[] = [
  { id: 'drawer', title: 'Drawer', kind: 'tool', href: '/design?add=drawer', path: ['Left menu', 'Add', 'Drawer'] },
  { id: 'shelf', title: 'Shelf', kind: 'tool', href: '/design?add=shelf' },
  { id: 'runner', title: 'Drawer runner length', kind: 'setting', href: '/settings#runner' },
];

let host: HTMLDivElement;
let root: Root;
let calls: number;
let reply: ChatEvent;

const transport: ChatTransport = {
  async *send() {
    calls += 1;
    yield reply;
  },
};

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

function mount(search?: PanelSearch): void {
  act(() => {
    root.render(<AssistantPanel transport={transport} renderMessages={() => null} search={search} />);
  });
}

function rows(): HTMLAnchorElement[] {
  return Array.from(host.querySelectorAll<HTMLAnchorElement>('[data-testid="assistant-panel-search-row"]'));
}

beforeEach(() => {
  calls = 0;
  reply = { type: 'error', code: 'daily_limit', resetsAt: new Date(Date.now() + 3_600_000).toISOString() };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('search when the AI refuses', () => {
  it('a daily limit refusal shows the reason and links from the app for the reader’s own words', async () => {
    mount({ entries: ENTRIES });
    await send('drwer');
    expect(calls).toBe(1);
    expect(must('assistant-panel-notice-title').textContent).toBe('Daily limit reached');
    expect(must('assistant-panel-notice-body').textContent).toMatch(/your time/);
    const links = rows();
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]!.getAttribute('href')).toBe('/design?add=drawer');
    expect(links.every((link) => link.getAttribute('href'))).toBe(true);
    expect(must('assistant-panel-search-spelling').textContent).toContain('drawer');
    expect(links[0]!.querySelector('mark')?.textContent).toBe('Drawer');
  });

  it('a refusal outside the chosen codes shows no results', async () => {
    reply = { type: 'error', code: 'not_signed_in' };
    mount({ entries: ENTRIES });
    await send('drawer');
    expect(find('assistant-panel-notice')).not.toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it('says plainly when nothing matches, naming what was searched', async () => {
    mount({ entries: ENTRIES });
    await send('qqqq');
    expect(must('assistant-panel-search-nothing').textContent).toContain('"qqqq"');
  });
});

describe('search toggle', () => {
  it('sends search the app with no AI call, and the box says so', async () => {
    mount({ entries: ENTRIES });
    const toggle = must('assistant-panel-search-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    act(() => toggle.click());
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect((must('assistant-panel-composer-input') as HTMLTextAreaElement).placeholder).toBe('Search this app (no AI)');
    await send('shelf');
    await send('drawer');
    expect(calls).toBe(0);
    expect(rows()[0]!.getAttribute('href')).toBe('/design?add=drawer');
  });

  it('opening a result hands the entry to the app', async () => {
    const onOpen = vi.fn((_entry: SearchEntry, event: { preventDefault: () => void }) => event.preventDefault());
    mount({ entries: ENTRIES, onOpen });
    act(() => must('assistant-panel-search-toggle').click());
    await send('runner');
    act(() => rows()[0]!.click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0]![0].id).toBe('runner');
  });

  it('arrow keys move between results', async () => {
    mount({ entries: ENTRIES });
    act(() => must('assistant-panel-search-toggle').click());
    await send('drawer');
    const [first, second] = rows();
    first!.focus();
    act(() => {
      first!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(second);
  });

  it('the number of results follows the setting', async () => {
    mount({ entries: ENTRIES, settings: { maxResults: 1 } });
    act(() => must('assistant-panel-search-toggle').click());
    await send('drawer');
    expect(rows()).toHaveLength(1);
    expect(must('assistant-panel-search-count').textContent).toBe('1 of 2 found');
  });
});

describe('without a search prop', () => {
  it('the panel has no toggle and a refusal shows only the notice', async () => {
    mount();
    expect(find('assistant-panel-search-toggle')).toBeNull();
    await send('drwer');
    expect(calls).toBe(1);
    expect(find('assistant-panel-notice')).not.toBeNull();
    expect(host.querySelector('a')).toBeNull();
  });
});
