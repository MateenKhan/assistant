import type { FontKind, FontRow } from './font-catalogue';

export const SYSTEM_FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif';

export const FALLBACK_FAMILY_BY_KIND: Readonly<Record<FontKind, string>> = {
  cursive: '"Segoe Script", "Brush Script MT", cursive',
  serif: 'Georgia, "Times New Roman", serif',
  sans: 'Arial, Helvetica',
  display: 'Impact, "Arial Narrow"',
};

export function fontStack(row: FontRow): string {
  return `"${row.family}", ${FALLBACK_FAMILY_BY_KIND[row.kind]}, ${SYSTEM_FONT_STACK}`;
}

export function canvasFont(row: FontRow, sizePx: number): string {
  return `${sizePx}px ${fontStack(row)}`;
}
