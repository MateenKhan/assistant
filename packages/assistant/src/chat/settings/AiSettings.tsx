import { useId, useMemo } from 'react';
import type { KeyCheck } from '../../browser/keys/key-check';
import type { KeyVault } from '../../browser/keys/key-vault';
import { useChatWords } from '../../chat-language/use-chat-words';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/icon-paths';
import {
  PAY_ALLOWED,
  PAY_CHOICES,
  aiSettingsTexts,
  resolveAiSettings,
  type AiSettingsInput,
  type AiSettingsSection,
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

const PAY_ICONS: Readonly<Record<PayWith, IconName>> = { credits: 'coins', 'own-key': 'key' };

export function AiSettings({ settings: input, vault, keyCheck, credits, onChange, 'data-testid': testId = 'ai-settings' }: AiSettingsProps) {
  const settings = useMemo(() => resolveAiSettings(input), [input]);
  const words = useChatWords();
  const texts = useMemo(() => aiSettingsTexts(settings, words), [settings, words]);
  const group = useId();
  const has = (section: AiSettingsSection): boolean => settings.sections.includes(section);
  const choices = has('pay') ? PAY_CHOICES.filter((choice) => PAY_ALLOWED[choice](settings)) : [];

  return (
    <div className="assistant-settings" data-testid={testId}>
      {choices.length > 0 ? (
        <section className="assistant-settings-section" aria-labelledby={`${group}-pay`}>
          <h3 className="assistant-settings-heading" id={`${group}-pay`}>
            {words.say('ai.pay')}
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
                <Icon name={PAY_ICONS[choice]} size={20} />
                <span>{words.say(`ai.pay.${choice}`)}</span>
              </label>
            ))}
          </div>
        </section>
      ) : null}
      {has('pay') && settings.allowCredits ? (
        <CreditSection
          data-testid={`${testId}-credits`}
          credits={credits}
          creditModel={settings.creditModel}
          onModel={(creditModel) => onChange({ ...settings, creditModel })}
        />
      ) : null}
      {has('keys') && settings.allowOwnKey ? (
        <OwnKeysSection data-testid={`${testId}-keys`} settings={settings} verdictWords={texts.verdictWords} vault={vault} keyCheck={keyCheck} />
      ) : null}
      <VoiceSearchSection data-testid={testId} settings={settings} onChange={onChange} />
      {settings.allowOwnKey || settings.keptForNote !== '' ? (
        <footer className="assistant-settings-section" data-testid={`${testId}-note`}>
          {settings.allowOwnKey ? <p className="assistant-settings-note">{texts.storageNote}</p> : null}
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
