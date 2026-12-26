import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatWindow } from '../chat/window/ChatWindow';
import { Picker } from './Picker';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const input = (): HTMLInputElement => host.querySelector<HTMLInputElement>('[data-testid="model-input"]')!;
const list = (): Element | null => host.querySelector('[data-testid="model-list"]');
const escape = (): void => void act(() => void input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));

describe('Escape in a list inside a chat window', () => {
  it('closes the list first, and the window only when no list is open', () => {
    const onClose = vi.fn();
    const picker = <Picker aria-label="Model" options={[{ value: 'a', label: 'A' }]} value="a" onChange={() => undefined} data-testid="model" />;
    act(() => root.render(<ChatWindow chats={[]} activeId={null} onClose={onClose} composer={picker}>{null}</ChatWindow>));
    act(() => input().focus());
    expect(list()).not.toBeNull();
    escape();
    expect(list()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
