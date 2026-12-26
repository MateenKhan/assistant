import { useCallback, useMemo, useState } from 'react';
import { choicesOf, parseChoices, withChoices, type AiChoices } from './ai-choices';
import type { AiSettingsInput, AiSettingsValue } from './ai-settings-config';

export const AI_SETTINGS_STORAGE_NAME = 'assistant-ai-settings';

const NO_SETTINGS: AiSettingsInput = {};

function readChoices(storageName: string): AiChoices {
  if (typeof window === 'undefined') return {};
  try {
    return parseChoices(window.localStorage.getItem(storageName));
  } catch {
    return {};
  }
}

function writeChoices(storageName: string, choices: AiChoices): void {
  try {
    window.localStorage.setItem(storageName, JSON.stringify(choices));
  } catch {
    return;
  }
}

export function useKeptAiSettings(
  base: AiSettingsInput = NO_SETTINGS,
  storageName: string = AI_SETTINGS_STORAGE_NAME,
): readonly [AiSettingsInput, (next: AiSettingsValue) => void] {
  const [choices, setChoices] = useState<AiChoices>(() => readChoices(storageName));
  const settings = useMemo(() => withChoices(base, choices), [base, choices]);
  const onChange = useCallback(
    (next: AiSettingsValue): void => {
      const chosen = choicesOf(next, base);
      setChoices(chosen);
      writeChoices(storageName, chosen);
    },
    [base, storageName],
  );
  return [settings, onChange];
}
