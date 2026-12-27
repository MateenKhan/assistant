import { readProviderKey, type ProviderKeyName } from '../env';
import type { ProviderRow } from './registry';

export type ChainLink = {
  provider: string;
  model?: string;
};

export type ChatProvider = ProviderRow | (Omit<ProviderRow, 'keyName'> & { managed: true });

export type ReadyLink = {
  row: ChatProvider;
  modelId: string;
  key: string;
};

export type KeyReader = (name: ProviderKeyName) => string | undefined;

function defaultModelOf(row: ChatProvider): string | undefined {
  return row.models[0]?.id;
}

function toReadyLink(link: ChainLink, rows: readonly ChatProvider[], readKey: KeyReader): ReadyLink | null {
  const row = rows.find((candidate) => candidate.id === link.provider);
  if (!row) return null;
  const modelId = link.model ?? defaultModelOf(row);
  if (!modelId) return null;
  if ('managed' in row && row.managed === true) return { row, modelId, key: '' };
  const key = 'keyName' in row ? readKey(row.keyName) : undefined;
  if (!key) return null;
  return { row, modelId, key };
}

export function readyLinks(
  chain: readonly ChainLink[],
  rows: readonly ChatProvider[],
  readKey: KeyReader = readProviderKey,
): ReadyLink[] {
  return chain.map((link) => toReadyLink(link, rows, readKey)).filter((link): link is ReadyLink => link !== null);
}
