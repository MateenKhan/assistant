import { readProviderKey, type ProviderKeyName } from '../env';
import { findProviderRow, type ProviderRow } from './registry';

export type ChainLink = {
  provider: string;
  model?: string;
};

export type ReadyLink = {
  row: ProviderRow;
  modelId: string;
  key: string;
};

export type KeyReader = (name: ProviderKeyName) => string | undefined;

function defaultModelOf(row: ProviderRow): string | undefined {
  return row.models[0]?.id;
}

function toReadyLink(link: ChainLink, rows: readonly ProviderRow[], readKey: KeyReader): ReadyLink | null {
  const row = findProviderRow(rows, link.provider);
  if (!row) return null;
  const key = readKey(row.keyName);
  const modelId = link.model ?? defaultModelOf(row);
  if (!key || !modelId) return null;
  return { row, modelId, key };
}

export function readyLinks(
  chain: readonly ChainLink[],
  rows: readonly ProviderRow[],
  readKey: KeyReader = readProviderKey,
): ReadyLink[] {
  return chain.map((link) => toReadyLink(link, rows, readKey)).filter((link): link is ReadyLink => link !== null);
}
