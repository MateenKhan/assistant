export interface LineStyle {
  readonly sizePercent?: number;
  readonly colour?: string;
  readonly bold?: boolean;
  readonly spacingPercent?: number;
  readonly upperCase?: boolean;
}

export type LineStyles = readonly (LineStyle | null)[];

export const LINE_SIZE_MIN_PERCENT = 20;
export const LINE_SIZE_MAX_PERCENT = 400;
export const LINE_SIZE_NEUTRAL_PERCENT = 100;
export const STYLED_LINES_MAX = 50;

export function isEmptyLineStyle(line: LineStyle | null | undefined): boolean {
  return (
    !line ||
    (line.sizePercent === undefined &&
      line.colour === undefined &&
      line.bold === undefined &&
      line.spacingPercent === undefined &&
      line.upperCase === undefined)
  );
}

export function hasLineStyles(lines: LineStyles | undefined): boolean {
  return !!lines && lines.some((line) => !isEmptyLineStyle(line));
}

export function lineStyleAt(lines: LineStyles | undefined, index: number): LineStyle | null {
  const line = lines?.[index];
  return isEmptyLineStyle(line) ? null : (line ?? null);
}

export function keptLineStyles(lines: LineStyles | undefined, lineCount: number): LineStyles | undefined {
  if (!lines) return undefined;
  const kept = lines.slice(0, Math.min(lineCount, STYLED_LINES_MAX)).map((line) => (isEmptyLineStyle(line) ? null : line));
  let end = kept.length;
  while (end > 0 && kept[end - 1] === null) end -= 1;
  return end === 0 ? undefined : kept.slice(0, end);
}

function withoutUnset(line: LineStyle): LineStyle {
  return Object.fromEntries(Object.entries(line).filter(([, value]) => value !== undefined)) as LineStyle;
}

export function withLineStyle(lines: LineStyles | undefined, index: number, patch: LineStyle): LineStyles | undefined {
  const next: (LineStyle | null)[] = Array.from({ length: Math.max(lines?.length ?? 0, index + 1) }, (_, at) => lines?.[at] ?? null);
  const merged = withoutUnset({ ...(next[index] ?? {}), ...patch });
  next[index] = isEmptyLineStyle(merged) ? null : merged;
  return keptLineStyles(next, next.length);
}

export function withoutLineSetting(lines: LineStyles | undefined, index: number, key: keyof LineStyle): LineStyles | undefined {
  return withLineStyle(lines, index, { [key]: undefined });
}
