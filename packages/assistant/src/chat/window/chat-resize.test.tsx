import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { ChatWindow } from './ChatWindow';

it('drags within limits, remembers the size, restores it after expanding and resets on double click', () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const resize = { storageKey: 'test-chat-width', initialPx: 400, minPx: 320, maxPx: 700 };
  const render = (key: string) => act(() => root.render(
    <ChatWindow key={key} resize={resize} chats={[]} activeId={null} composer={null}>{null}</ChatWindow>
  ));
  const edge = () => host.querySelector<HTMLElement>('.assistant-chat-resize')!;
  const size = () => Number(edge().getAttribute('aria-valuenow'));
  const toggle = () => act(() => host.querySelector<HTMLElement>('[data-testid="chat-window-header-wider"]')!.click());
  try {
    render('first');
    expect(size()).toBe(400);
    edge().setPointerCapture = () => {};
    const drag = (type: string, clientX: number) => act(() => {
      edge().dispatchEvent(new MouseEvent(type, { clientX, button: 0, bubbles: true }));
    });
    drag('pointerdown', 600);
    drag('pointermove', 90);
    drag('pointerup', 90);
    expect(size()).toBe(700);
    act(() => { edge().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
    expect(size()).toBe(684);
    render('reopened');
    expect(size()).toBe(684);
    toggle();
    expect(size()).toBe(700);
    toggle();
    expect(size()).toBe(684);
    act(() => { edge().dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
    expect(size()).toBe(400);
    expect(localStorage.getItem(resize.storageKey)).toBe('400');
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem(resize.storageKey);
  }
});
