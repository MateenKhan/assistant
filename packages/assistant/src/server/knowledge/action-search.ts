import type { ActionRow } from '../../actions/action-types';
import { cosineToUnit } from './vector-math';

export function actionDocuments(rows: readonly ActionRow[]) {
  return rows.map(({ name, description }) => ({
    id: 'assistant:action:' + name,
    text: name.replaceAll('_', ' ') + '. ' + description,
  }));
}

// keep: Share the application's knowledge sync and its model/text invalidation.
export function actionSearch(rows: readonly ActionRow[], vectors: ReadonlyMap<string, Float32Array>, limit = 3) {
  const entries = actionDocuments(rows).map(({ id }, i) => ({ id, name: rows[i]!.name }));
  return (query: Float32Array) => entries.flatMap(({ id, name }) => {
    const vector = vectors.get(id);
    if (!vector || vector.length !== query.length) return [];
    const score = cosineToUnit(vector, query);
    return Number.isFinite(score) ? [{ name, score }] : [];
  }).sort((a, b) => b.score - a.score).slice(0, limit).map(({ name }) => name);
}
