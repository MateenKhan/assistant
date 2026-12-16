import { roundedSeconds, sortedByTime, type ListedEvent } from './event-list-model';
import { restoredEventList } from './saved-event-list';

export const MAX_TEMPLATES = 40;
export const TEMPLATE_NAME_MAX = 40;

export type EventTemplate = { readonly name: string; readonly rows: readonly ListedEvent[] };

export function templateOf(name: string, rows: readonly ListedEvent[]): EventTemplate | null {
  const trimmed = name.trim().slice(0, TEMPLATE_NAME_MAX);
  if (trimmed === '' || rows.length === 0) return null;
  const sorted = sortedByTime(rows);
  const first = sorted[0].atSeconds;
  return { name: trimmed, rows: sorted.map((row) => ({ ...row, atSeconds: roundedSeconds(row.atSeconds - first) })) };
}

export function appliedTemplate(template: EventTemplate, offsetSeconds: number, newId: () => string): ListedEvent[] {
  return template.rows.map((row) => ({ ...row, id: newId(), atSeconds: roundedSeconds(row.atSeconds + offsetSeconds) }));
}

export function withTemplate(templates: readonly EventTemplate[], template: EventTemplate): EventTemplate[] {
  return [template, ...templates.filter((each) => each.name !== template.name)].slice(0, MAX_TEMPLATES);
}

export function withoutTemplate(templates: readonly EventTemplate[], name: string): EventTemplate[] {
  return templates.filter((each) => each.name !== name);
}

export function restoredTemplates(raw: unknown, knownKinds?: ReadonlySet<string>): EventTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: EventTemplate[] = [];
  for (const item of raw.slice(0, MAX_TEMPLATES)) {
    if (typeof item !== 'object' || item === null) continue;
    const { name, rows } = item as { name?: unknown; rows?: unknown };
    const kept = restoredEventList(rows, knownKinds);
    if (typeof name === 'string' && name.trim() !== '' && kept.length > 0) out.push({ name: name.trim().slice(0, TEMPLATE_NAME_MAX), rows: kept });
  }
  return out;
}
