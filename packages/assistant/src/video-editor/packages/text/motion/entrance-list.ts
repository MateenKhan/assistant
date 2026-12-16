import { type NamedRow, textKit } from '../host-port';

export const ENTRANCES_MAX = 3;

const ENTRANCE_JOIN = '+';

type SoloRow = NamedRow & { readonly solo?: string | null };

function soloById(): ReadonlyMap<string, string | null> {
  const rows: readonly SoloRow[] = textKit().entrances;
  return new Map(rows.map((row) => [row.id, row.solo ?? null]));
}

export function normalisedEntrances(ids: readonly string[]): readonly string[] {
  const solos = soloById();
  let kept: string[] = [];
  for (const id of ids) {
    if (!solos.has(id)) continue;
    const solo = solos.get(id) ?? null;
    kept = kept.filter((each) => each !== id && (solo === null || solos.get(each) !== solo));
    kept.push(id);
  }
  return kept.slice(-ENTRANCES_MAX);
}

export function entranceIds(id: string): readonly string[] {
  if (id === textKit().noEntrance) return [];
  return normalisedEntrances(id.split(ENTRANCE_JOIN));
}

export function joinedEntrances(ids: readonly string[]): string {
  const kept = normalisedEntrances(ids);
  return kept.length > 0 ? kept.join(ENTRANCE_JOIN) : textKit().noEntrance;
}

export function toggledEntrance(current: string, id: string): string {
  if (id === textKit().noEntrance) return id;
  const ids = entranceIds(current);
  return joinedEntrances(ids.includes(id) ? ids.filter((each) => each !== id) : [...ids, id]);
}

export function hasEntrance(current: string, id: string): boolean {
  return entranceIds(current).includes(id);
}
