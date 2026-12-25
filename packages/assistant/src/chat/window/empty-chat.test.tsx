import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatWords } from '../../chat-language/chat-language';
import hindi from '../../chat-language/languages/hi.json';
import { dayPart } from './day-part';
import { EmptyChat } from './EmptyChat';
import { resolveWindowSettings, type WindowSettings } from './window-settings';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const at = (hour: number, minute = 0): void => void vi.setSystemTime(new Date(2026, 11, 26, hour, minute));
const show = (settings: WindowSettings): void => act(() => root.render(<EmptyChat settings={settings} data-testid="empty" />));
const text = (part: string): string | null => host.querySelector(`[data-testid="empty-${part}"]`)?.textContent ?? null;

describe('the part of the day', () => {
  it('changes at 5, 12, 17 and 22', () => {
    const parts = Array.from({ length: 24 }, (_, hour) => dayPart(hour));
    expect(parts.slice(0, 5)).toEqual(Array(5).fill('night'));
    expect(parts.slice(5, 12)).toEqual(Array(7).fill('morning'));
    expect(parts.slice(12, 17)).toEqual(Array(5).fill('afternoon'));
    expect(parts.slice(17, 22)).toEqual(Array(5).fill('evening'));
    expect(parts.slice(22)).toEqual(['night', 'night']);
  });
});

describe('an empty chat', () => {
  it.each([
    [8, 'Good morning'],
    [13, 'Good afternoon'],
    [19, 'Good evening'],
    [2, 'Working late?'],
  ])('greets by the time of day at %i', (hour, greeting) => {
    at(hour);
    show(resolveWindowSettings());
    expect(text('greeting')).toBe(greeting);
    expect(text('line')).toBe('What would you like to know?');
  });

  it('shows nothing but the greeting and one line until the app asks for more', () => {
    at(8);
    show(resolveWindowSettings());
    expect([...host.querySelectorAll('[data-testid]')].map((part) => part.getAttribute('data-testid'))).toEqual(['empty', 'empty-greeting', 'empty-line']);
  });

  it('names the person and the assistant when the app gives the names', () => {
    at(8);
    show(resolveWindowSettings({ personName: 'Asha', assistantName: 'Shop helper' }));
    expect(text('greeting')).toBe('Good morning, Asha');
    expect(text('name')).toBe('Shop helper');
  });

  it('greets in the language of the chat', () => {
    at(8);
    show(resolveWindowSettings({ personName: 'आशा' }, chatWords([hindi])));
    expect(text('greeting')).toBe('सुप्रभात, आशा');
  });

  it('puts the name inside the question it asks at night, where each language wants it', () => {
    at(2);
    show(resolveWindowSettings({ personName: 'Asha' }));
    expect(text('greeting')).toBe('Working late, Asha?');
    show(resolveWindowSettings({ personName: 'आशा' }, chatWords([hindi])));
    expect(text('greeting')).toBe('आशा, देर रात तक काम?');
  });

  it('changes the greeting while the chat stays open', () => {
    at(11, 58);
    show(resolveWindowSettings());
    expect(text('greeting')).toBe('Good morning');
    act(() => void vi.advanceTimersByTime(3 * 60_000));
    expect(text('greeting')).toBe('Good afternoon');
  });

  it('shows only its line when the greeting is off, and words given by the app win', () => {
    at(8);
    show(resolveWindowSettings({ greeting: false, labels: { emptyLine: 'Ask about your order' } }));
    expect(text('greeting')).toBeNull();
    expect(text('line')).toBe('Ask about your order');
    show(resolveWindowSettings({ personName: 'Asha', labels: { greeting: (part, name) => `${part} ${name}` } }));
    expect(text('greeting')).toBe('morning Asha');
  });
});
