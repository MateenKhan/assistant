import {
  COLOUR_VARIABLES,
  SHAPE_VARIABLES,
  type ColourRole,
  type ShapeRole,
  type ThemeMode,
} from '../config/assistant-config';
import { DARK_THEME, LIGHT_THEME, type ThemeValues } from './theme-values';

export type ThemeShade = 'light' | 'dark';

export type ThemeOptions = {
  mode?: ThemeMode;
  colours?: Partial<Record<ColourRole, string>>;
};

export type SchemeQuery = Pick<MediaQueryList, 'matches' | 'addEventListener' | 'removeEventListener'>;

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

const THEMES: Readonly<Record<ThemeShade, ThemeValues>> = { light: LIGHT_THEME, dark: DARK_THEME };

const COLOUR_ROLES = Object.keys(COLOUR_VARIABLES) as ColourRole[];
const SHAPE_ROLES = Object.keys(SHAPE_VARIABLES) as ShapeRole[];

export function resolveShade(mode: ThemeMode, prefersDark: boolean): ThemeShade {
  if (mode !== 'auto') return mode;
  return prefersDark ? 'dark' : 'light';
}

export function themeVariables(
  shade: ThemeShade,
  colours: Partial<Record<ColourRole, string>> = {},
): Record<string, string> {
  const values = THEMES[shade];
  const variables: Record<string, string> = {};
  for (const role of COLOUR_ROLES) variables[COLOUR_VARIABLES[role]] = colours[role] ?? values[role];
  for (const role of SHAPE_ROLES) variables[SHAPE_VARIABLES[role]] = values[role];
  return variables;
}

function paintRoot(root: HTMLElement, shade: ThemeShade, colours: Partial<Record<ColourRole, string>> | undefined): void {
  for (const [name, value] of Object.entries(themeVariables(shade, colours))) root.style.setProperty(name, value);
  root.style.colorScheme = shade;
  root.dataset.assistantTheme = shade;
}

function systemSchemeQuery(): SchemeQuery | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(DARK_SCHEME_QUERY);
}

export function applyTheme(
  root: HTMLElement,
  options: ThemeOptions = {},
  scheme: SchemeQuery | null = systemSchemeQuery(),
): () => void {
  const mode = options.mode ?? 'auto';
  const paint = (): void => paintRoot(root, resolveShade(mode, scheme?.matches ?? false), options.colours);
  paint();
  if (mode !== 'auto' || !scheme) return () => undefined;
  scheme.addEventListener('change', paint);
  return () => scheme.removeEventListener('change', paint);
}
