import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyVault } from '../../browser/keys/key-vault';
import { modelFor, modelsFor, readSavedModels, type ModelPick, type SavedModels } from '../../browser/keys/model-choice';
import { DEFAULT_MODELS, PROVIDER_IDS, type ProviderId } from '../../browser/keys/providers';
import { readsAll, type MediaKind } from '../../media/media-kinds';
import type { AiSettingsValue } from '../settings/ai-settings-config';

export type ModelChoiceState = {
  options: readonly ModelPick[];
  value: ModelPick | null;
  noKeys: boolean;
  missing: { kind: MediaKind; names: string } | null;
  choose: (pick: ModelPick) => void;
  refresh: () => void;
};

type Settings = Pick<AiSettingsValue, 'keyModels' | 'modelReads' | 'providers' | 'providerNames'>;

export function useModelChoice(vault: KeyVault | null, settings: Settings, kinds: readonly MediaKind[]): ModelChoiceState {
  const { keyModels, modelReads, providers, providerNames } = settings;
  const [saved, setSaved] = useState<SavedModels | null>(null);
  const turn = useRef(0);

  const refresh = useCallback(() => {
    turn.current += 1;
    const mine = turn.current;
    if (!vault) return setSaved(null);
    const defaults = Object.fromEntries(PROVIDER_IDS.map((provider) => [provider, keyModels[provider]?.[0] ?? DEFAULT_MODELS[provider]]));
    readSavedModels(vault, defaults as Record<ProviderId, string>).then(
      (next) => {
        if (turn.current === mine) setSaved(next);
      },
      () => undefined,
    );
  }, [vault, keyModels]);

  useEffect(() => {
    refresh();
    return () => {
      turn.current += 1;
    };
  }, [refresh]);

  const choose = useCallback(
    ({ provider, model }: ModelPick) => {
      if (!vault) return;
      Promise.all([vault.setDefaultProvider(provider), vault.setPreferredModel(provider, model)]).then(refresh, () => undefined);
    },
    [vault, refresh],
  );

  return useMemo(() => {
    const options = saved ? modelsFor(saved, keyModels, kinds, modelReads) : [];
    const lacking = saved && options.length === 0 ? kinds.filter((kind) => modelsFor(saved, keyModels, [kind], modelReads).length === 0) : [];
    const kind = lacking.at(-1);
    const able = kind ? providers.filter((provider) => keyModels[provider].some((model) => readsAll(provider, model, [kind], modelReads))) : [];
    return {
      options,
      value: saved ? modelFor(saved, keyModels, kinds, modelReads) : null,
      noKeys: saved !== null && saved.picks.length === 0,
      missing: kind ? { kind, names: able.map((provider) => providerNames[provider]).join(', ') } : null,
      choose,
      refresh,
    };
  }, [saved, keyModels, modelReads, providers, providerNames, kinds, choose, refresh]);
}
