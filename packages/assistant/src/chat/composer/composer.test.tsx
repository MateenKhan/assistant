import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { AssistantPanel } from '../panel/AssistantPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MEGABYTE = 1024 * 1024;

let host: HTMLDivElement;
let root: Root;
let sent: ChatMessage[][];

const transport: ChatTransport = {
  async *send(messages) {
    sent.push(messages);
    yield { type: 'text', delta: 'ok' };
    yield { type: 'done' };
  },
};

function must<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = host.querySelector<T>(`[data-testid="${id}"]`);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function typeInto(field: HTMLTextAreaElement, text: string): void {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function press(element: HTMLElement, key: string, init: KeyboardEventInit = {}): void {
  act(() => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  });
}

function mount(mentions = [{ id: 'k1', name: 'Kitchen cupboard' }, { id: 'w1', name: 'Wardrobe' }]): void {
  act(() => {
    root.render(<AssistantPanel transport={transport} mentions={mentions} renderMessages={() => null} />);
  });
}

beforeEach(() => {
  sent = [];
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('message box', () => {
  it('Enter sends the message and Shift+Enter does not', async () => {
    mount();
    const field = must<HTMLTextAreaElement>('assistant-panel-composer-input');
    typeInto(field, 'first line');
    press(field, 'Enter', { shiftKey: true });
    expect(sent).toHaveLength(0);
    press(field, 'Enter');
    await act(async () => {
      await Promise.resolve();
    });
    expect(sent).toEqual([[{ role: 'user', content: 'first line' }]]);
    expect(field.value).toBe('');
  });

  it('refuses a dropped 20 MB picture and says why', () => {
    mount();
    const big = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 20 * MEGABYTE });
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [big], types: ['Files'] } });
    act(() => {
      must('assistant-panel-drop').dispatchEvent(drop);
    });
    expect(must('assistant-panel-composer-refusals').textContent).toBe(
      'big.png was not added: it is 20 MB and the most this box takes is 10 MB.',
    );
    expect(host.querySelector('[data-testid^="assistant-panel-composer-file-"]')).toBeNull();
  });

  it('an @ choice by keyboard becomes a chip and leaves the text clean', () => {
    mount();
    const field = must<HTMLTextAreaElement>('assistant-panel-composer-input');
    typeInto(field, 'move @war');
    expect(must('assistant-panel-composer-mentions').textContent).toBe('Wardrobe');
    press(field, 'Enter');
    expect(must('assistant-panel-composer-mention-w1').textContent).toContain('Wardrobe');
    expect(field.value).toBe('move ');
    expect(sent).toHaveLength(0);
  });
});
