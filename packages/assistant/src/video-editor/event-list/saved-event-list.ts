import { roundedSeconds, type EventSettings, type ListedEvent } from './event-list-model';
import { restoredRepeat } from './event-repeat';

export { restoredRepeat } from './event-repeat';

export const MAX_LISTED_EVENTS = 256;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function restoredSettings(raw: unknown): EventSettings {
  if (!isRecord(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

export function restoredRow(raw: unknown): ListedEvent | null {
  if (!isRecord(raw)) return null;
  const { id, atSeconds, kindId } = raw;
  if (typeof id !== 'string' || id === '' || typeof kindId !== 'string' || kindId === '') return null;
  if (typeof atSeconds !== 'number' || !Number.isFinite(atSeconds) || atSeconds < 0) return null;
  return { id, atSeconds: roundedSeconds(atSeconds), kindId, settings: restoredSettings(raw.settings), repeat: restoredRepeat(raw.repeat) };
}

export function restoredEventList(raw: unknown, knownKinds?: ReadonlySet<string>): ListedEvent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ListedEvent[] = [];
  for (const item of raw.slice(0, MAX_LISTED_EVENTS)) {
    const row = restoredRow(item);
    if (!row || seen.has(row.id) || (knownKinds && !knownKinds.has(row.kindId))) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}
