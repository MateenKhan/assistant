import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installEditorHost } from '../cutting-room/host/current';
import { ComposerGate } from '../composer-app/ComposerGate';

const SPOT = 'composer-pads-locked-spot';
const BUTTON = 'composer-pads-locked-open';

let host: HTMLDivElement;
let root: Root;

function must(id: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

const tipOpen = (): boolean => document.querySelector('[role="tooltip"]') !== null;

function stopEscapeOnWindow(event: KeyboardEvent): void {
  if (event.key === 'Escape') event.stopPropagation();
}

function mousePointer(type: 'pointerover' | 'pointerout', target: Element, related: Element): void {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget: related });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  target.dispatchEvent(event);
}

function pressEscape(on: Element): void {
  act(() => {
    on.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  window.addEventListener('keydown', stopEscapeOnWindow, true);
  installEditorHost({ name: 'test' });
  act(() =>
    root.render(
      <ComposerGate>
        <div />
      </ComposerGate>,
    ),
  );
});

afterEach(() => {
  window.removeEventListener('keydown', stopEscapeOnWindow, true);
  act(() => root.unmount());
  host.remove();
});

describe('a locked feature card closes on Escape inside an editor that takes Escape first', () => {
  it('closes when a key layer on the window stops Escape before it reaches the card', () => {
    act(() => must(BUTTON).focus());
    expect(tipOpen()).toBe(true);
    pressEscape(must(BUTTON));
    expect(tipOpen()).toBe(false);
  });

  it('stays closed while the pointer rests on the feature, and opens again once the pointer leaves and returns', () => {
    act(() => mousePointer('pointerover', must(BUTTON), document.body));
    expect(tipOpen()).toBe(true);
    pressEscape(document.body);
    expect(tipOpen()).toBe(false);
    act(() => mousePointer('pointerover', must(BUTTON), document.body));
    expect(tipOpen()).toBe(false);
    act(() => mousePointer('pointerout', must(SPOT), document.body));
    act(() => mousePointer('pointerover', must(BUTTON), document.body));
    expect(tipOpen()).toBe(true);
  });
});
