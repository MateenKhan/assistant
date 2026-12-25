import { useId, useMemo } from 'react';
import type { KeyCheck } from '../../browser/keys/key-check';
import type { KeyVault } from '../../browser/keys/key-vault';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/icon-paths';
import {
  PAY_ALLOWED,
  PAY_CHOICES,
  resolveAiSettings,
  type AiSettingsInput,
  type AiSettingsValue,
  type CreditInfo,
  type PayWith,
} from './ai-settings-config';
import { CreditSection } from './CreditSection';
import { OwnKeysSection } from './OwnKeysSection';
import { VoiceSearchSection } from './VoiceSearchSection';
import './settings.css';

export type AiSettingsProps = {
  settings?: AiSettingsInput;
  vault: KeyVault;
  keyCheck: Pick<KeyCheck, 'checkSaved'>;
  credits?: CreditInfo;
  onChange: (next: AiSettingsValue) => void;
  'data-testid'?: string;
};

const PAY_WORDS: Readonly<Record<PayWith, { label: string; icon: IconName }>> = {
  credits: { label: "This app's credits", icon: 'coins' },
  'own-key': { label: 'Your own key', icon: 'key' },
};

export function AiSettings({ settings: input, vault, keyCheck, credits, onChange, 'data-testid': testId = 'ai-settings' }: AiSettingsProps) {
  const settings = useMemo(() => resolveAiSettings(input), [input]);
  const group = useId();
  const choices = PAY_CHOICES.filter((choice) => PAY_ALLOWED[choice](settings));

  return (
    <div className="assistant-settings" data-testid={testId}>
      {choices.length > 0 ? (
        <section className="assistant-settings-section" aria-labelledby={`${group}-pay`}>
          <h3 className="assistant-settings-heading" id={`${group}-pay`}>
            How you pay
          </h3>
          <div className="assistant-settings-choices" role="radiogroup" aria-labelledby={`${group}-pay`}>
            {choices.map((choice) => (
              <label className="assistant-settings-choice" key={choice} data-testid={`${testId}-pay-${choice}`}>
                <input
                  type="radio"
                  name={group}
                  value={choice}
                  checked={settings.payWith === choice}
                  onChange={() => onChange({ ...settings, payWith: choice })}
                />
                <Icon name={PAY_WORDS[choice].icon} size={20} />
                <span>{PAY_WORDS[choice].label}</span>
              </label>
            ))}
          </div>
        </section>
      ) : null}
      {settings.allowCredits ? (
        <CreditSection
          data-testid={`${testId}-credits`}
          credits={credits}
          creditModel={settings.creditModel}
          onModel={(creditModel) => onChange({ ...settings, creditModel })}
        />
      ) : null}
      {settings.allowOwnKey ? (
        <OwnKeysSection data-testid={`${testId}-keys`} settings={settings} vault={vault} keyCheck={keyCheck} />
      ) : null}
      <VoiceSearchSection data-testid={testId} settings={settings} onChange={onChange} />
      {settings.allowOwnKey || settings.keptForNote !== '' ? (
        <footer className="assistant-settings-section" data-testid={`${testId}-note`}>
          {settings.allowOwnKey ? <p className="assistant-settings-note">{settings.storageNote}</p> : null}
          {settings.keptForNote !== '' ? (
            <p className="assistant-settings-note" data-testid={`${testId}-kept-for`}>
              {settings.keptForNote}
            </p>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}
