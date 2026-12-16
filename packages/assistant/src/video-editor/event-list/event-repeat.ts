export const TIME_DECIMALS = 3;

export type EventRepeat =
  | { readonly kind: 'none' }
  | { readonly kind: 'every'; readonly everySeconds: number; readonly count: number | null }
  | { readonly kind: 'beat'; readonly count: number | null };

export const NO_REPEAT: EventRepeat = Object.freeze({ kind: 'none' });

export function roundedSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const scale = 10 ** TIME_DECIMALS;
  return Math.max(0, Math.round(seconds * scale) / scale);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function countOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.round(value) : null;
}

export function restoredRepeat(raw: unknown): EventRepeat {
  if (!isRecord(raw)) return NO_REPEAT;
  if (raw.kind === 'every' && typeof raw.everySeconds === 'number' && Number.isFinite(raw.everySeconds) && raw.everySeconds > 0) return { kind: 'every', everySeconds: roundedSeconds(raw.everySeconds), count: countOf(raw.count) };
  if (raw.kind === 'beat') return { kind: 'beat', count: countOf(raw.count) };
  return NO_REPEAT;
}
