import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyVault, MaskedKey } from '../../browser/keys/key-vault';
import type { ProviderId } from '../../browser/keys/providers';

export type SavedKeys = {
  loaded: boolean;
  masked: Readonly<Partial<Record<ProviderId, MaskedKey>>>;
  models: Readonly<Partial<Record<ProviderId, string>>>;
  defaultProvider: ProviderId | null;
};

const EMPTY: SavedKeys = { loaded: false, masked: {}, models: {}, defaultProvider: null };

async function readSaved(vault: KeyVault, providers: readonly ProviderId[]): Promise<SavedKeys> {
  const masked: Partial<Record<ProviderId, MaskedKey>> = {};
  for (const entry of await vault.maskedKeys()) masked[entry.provider] = entry;
  const models: Partial<Record<ProviderId, string>> = {};
  for (const provider of providers) {
    const model = await vault.preferredModel(provider);
    if (model) models[provider] = model;
  }
  return { loaded: true, masked, models, defaultProvider: await vault.defaultProvider() };
}

export function useSavedKeys(
  vault: KeyVault,
  providers: readonly ProviderId[],
): { saved: SavedKeys; refresh: () => Promise<void> } {
  const [saved, setSaved] = useState<SavedKeys>(EMPTY);
  const live = useRef(true);
  const refresh = useCallback(async () => {
    const next = await readSaved(vault, providers);
    if (live.current) setSaved(next);
  }, [vault, providers]);

  useEffect(() => {
    live.current = true;
    refresh().catch(() => undefined);
    return () => {
      live.current = false;
    };
  }, [refresh]);

  return { saved, refresh };
}
