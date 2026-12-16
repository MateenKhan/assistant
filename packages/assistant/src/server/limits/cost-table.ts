import type { CallUsage } from '../call-gate';

export type CostRow = {
  modelId: string;
  inputPerMillion: number;
  outputPerMillion: number;
};

export type CostTable = {
  creditsFor(modelId: string, usage: CallUsage): number;
  costRank(modelId: string): number;
};

const MILLION = 1_000_000;
const NO_PRICE: CostRow = { modelId: '', inputPerMillion: 0, outputPerMillion: 0 };

function key(modelId: string): string {
  return modelId.trim().toLowerCase();
}

function weight(row: CostRow): number {
  return row.inputPerMillion + row.outputPerMillion;
}

function costliest(rows: readonly CostRow[]): CostRow {
  return rows.reduce((high, row) => (weight(row) > weight(high) ? row : high), rows[0] ?? NO_PRICE);
}

function tokens(count: number): number {
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

export function creditsForRow(row: CostRow, usage: CallUsage): number {
  const raw = (tokens(usage.inputTokens) * row.inputPerMillion + tokens(usage.outputTokens) * row.outputPerMillion) / MILLION;
  return Math.max(1, Math.ceil(raw));
}

export function createCostTable(rows: readonly CostRow[]): CostTable {
  const byModel = new Map(rows.map((row) => [key(row.modelId), row]));
  const highest = costliest(rows);
  const weights = [...new Set(rows.map(weight))].sort((a, b) => a - b);
  const rowFor = (modelId: string): CostRow => byModel.get(key(modelId)) ?? highest;
  return {
    creditsFor: (modelId, usage) => creditsForRow(rowFor(modelId), usage),
    costRank: (modelId) => weights.indexOf(weight(rowFor(modelId))) + 1,
  };
}
