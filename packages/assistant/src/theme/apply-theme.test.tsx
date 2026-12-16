import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLOUR_VARIABLES, SHAPE_VARIABLES, type ColourRole } from '../config/assistant-config';
import { applyTheme, type SchemeQuery } from './apply-theme';
import { DARK_THEME, LIGHT_THEME } from './theme-values';
import { ThemeScope } from './ThemeScope';

type FakeScheme = SchemeQuery & { flip: (matches: boolean) => void };

function fakeScheme(matches: boolean): FakeScheme {
  const listeners = new Set<() => void>();
  const scheme = {
    matches,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    flip: (next: boolean) => {
      scheme.matches = next;
      for (const listener of listeners) listener();
    },
  };
  return scheme as unknown as FakeScheme;
}

const ROLES = Object.keys(COLOUR_VARIABLES) as ColourRole[];
const read = (element: HTMLElement, role: ColourRole): string => element.style.getPropertyValue(COLOUR_VARIABLES[role]);

let host: HTMLDivElement;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(() => {
  host.remove();
  document.documentElement.removeAttribute('style');
});

describe('applyTheme', () => {
  it('writes every colour role, the radius and the font on the assistant root only', () => {
    applyTheme(host, { mode: 'light' }, fakeScheme(false));
    for (const role of ROLES) expect(read(host, role)).toBe(LIGHT_THEME[role]);
    expect(host.style.getPropertyValue(SHAPE_VARIABLES.radius)).toBe(LIGHT_THEME.radius);
    expect(host.style.getPropertyValue(SHAPE_VARIABLES.font)).not.toBe('');
    for (const role of ROLES) expect(read(document.documentElement, role)).toBe('');
    for (const role of ROLES) expect(read(document.body, role)).toBe('');
  });

  it('lets an app colour replace one role and keeps the default for the rest', () => {
    applyTheme(host, { mode: 'dark', colours: { accent: '#ff5500' } }, fakeScheme(false));
    expect(read(host, 'accent')).toBe('#ff5500');
    for (const role of ROLES.filter((r) => r !== 'accent')) expect(read(host, role)).toBe(DARK_THEME[role]);
  });

  it('follows the system scheme in auto mode, and stops following when released', () => {
    const scheme = fakeScheme(true);
    const release = applyTheme(host, { mode: 'auto' }, scheme);
    expect(read(host, 'panel')).toBe(DARK_THEME.panel);
    expect(host.dataset.assistantTheme).toBe('dark');
    scheme.flip(false);
    expect(read(host, 'panel')).toBe(LIGHT_THEME.panel);
    release();
    scheme.flip(true);
    expect(read(host, 'panel')).toBe(LIGHT_THEME.panel);
  });

  it('ignores the system scheme when the mode is fixed', () => {
    const scheme = fakeScheme(true);
    applyTheme(host, { mode: 'light' }, scheme);
    scheme.flip(true);
    expect(read(host, 'page')).toBe(LIGHT_THEME.page);
  });

  it('keeps the light and dark values different for every colour role that sets a surface or text', () => {
    for (const role of ['page', 'panel', 'line', 'text', 'quietText'] as const) {
      expect(LIGHT_THEME[role]).not.toBe(DARK_THEME[role]);
    }
  });
});

describe('ThemeScope', () => {
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
  });

  it('paints its own element and repaints when the mode changes', () => {
    act(() => root.render(<ThemeScope data-testid="scope" mode="light" />));
    const scope = host.querySelector<HTMLElement>('[data-testid="scope"]');
    expect(scope).not.toBeNull();
    expect(read(scope as HTMLElement, 'panel')).toBe(LIGHT_THEME.panel);
    act(() => root.render(<ThemeScope data-testid="scope" mode="dark" />));
    expect(read(scope as HTMLElement, 'panel')).toBe(DARK_THEME.panel);
    expect(read(host, 'panel')).toBe('');
  });
});
