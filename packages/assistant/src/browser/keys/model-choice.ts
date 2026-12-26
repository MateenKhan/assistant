import { readsAll, type MediaKind, type ModelReads } from '../../media/media-kinds';
import type { KeyVault } from './key-vault';
import { liveModel, type KeyModels, type ProviderId } from './providers';

export type ModelPick = { provider: ProviderId; model: string };

export type SavedModels = {
  usual: ProviderId | null;
  picks: readonly ModelPick[];
};

export async function readSavedModels(vault: KeyVault, defaults: Readonly<Record<ProviderId, string>>): Promise<SavedModels> {
  const picks: ModelPick[] = [];
  for (const provider of await vault.savedProviders()) {
    const saved = await vault.preferredModel(provider);
    picks.push({ provider, model: saved ? liveModel(saved) : defaults[provider] });
  }
  return { usual: await vault.defaultProvider(), picks };
}

export function modelsFor(saved: SavedModels, keyModels: KeyModels, kinds: readonly MediaKind[], own?: ModelReads): ModelPick[] {
  return saved.picks.flatMap(({ provider, model }) =>
    [...new Set([model, ...keyModels[provider]])].filter((id) => readsAll(provider, id, kinds, own)).map((id) => ({ provider, model: id })),
  );
}

export function modelFor(saved: SavedModels, keyModels: KeyModels, kinds: readonly MediaKind[], own?: ModelReads): ModelPick | null {
  const able = modelsFor(saved, keyModels, kinds, own);
  return able.find((pick) => pick.provider === saved.usual) ?? able[0] ?? null;
}
