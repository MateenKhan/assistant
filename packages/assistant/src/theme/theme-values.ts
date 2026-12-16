import type { ColourRole, ShapeRole } from '../config/assistant-config';

export type ThemeValues = Readonly<Record<ColourRole | ShapeRole, string>>;

const SHAPE = {
  radius: '0.5rem',
  font: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};

export const LIGHT_THEME: ThemeValues = {
  page: '#ffffff',
  panel: '#f6f7f9',
  line: '#d9dde3',
  text: '#1b1f24',
  quietText: '#5b6470',
  accent: '#2563eb',
  waiting: '#b7791f',
  danger: '#c53030',
  assistant: '#6d28d9',
  addedLine: '#e6f6ea',
  removedLine: '#fbe9e9',
  codeText: '#1b1f24',
  codeKeyword: '#7c3aed',
  codeString: '#047857',
  codeComment: '#6b7280',
  ...SHAPE,
};

export const DARK_THEME: ThemeValues = {
  page: '#0f1115',
  panel: '#171a21',
  line: '#2a2f3a',
  text: '#e6e8ec',
  quietText: '#9aa3af',
  accent: '#60a5fa',
  waiting: '#f6c35b',
  danger: '#f87171',
  assistant: '#a78bfa',
  addedLine: '#12301d',
  removedLine: '#3a1616',
  codeText: '#e6e8ec',
  codeKeyword: '#c4b5fd',
  codeString: '#6ee7b7',
  codeComment: '#9ca3af',
  ...SHAPE,
};
