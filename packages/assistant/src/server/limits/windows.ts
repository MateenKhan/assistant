const DAY_MS = 86_400_000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function dayWindow(now: Date): string {
  return `day:${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
}

export function monthWindow(now: Date): string {
  return `month:${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`;
}

export function nextUtcMidnight(now: Date): Date {
  return new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS + DAY_MS);
}

export function nextUtcMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

export const DAY_KEY_TTL_SECONDS = 2 * 86_400;
export const MONTH_KEY_TTL_SECONDS = 32 * 86_400;
