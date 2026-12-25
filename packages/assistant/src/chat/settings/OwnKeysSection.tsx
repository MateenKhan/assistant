import type { KeyCheck } from '../../browser/keys/key-check';
import type { KeyVault } from '../../browser/keys/key-vault';
import type { ProviderId } from '../../browser/keys/providers';
import { useChatWords } from '../../chat-language/use-chat-words';
import { Picker } from '../../ui/Picker';
import type { AiSettingsValue } from './ai-settings-config';
import { KeyRow } from './KeyRow';
import { useSavedKeys } from './use-saved-keys';

export type OwnKeysSectionProps = {
  'data-testid': string;
  settings: AiSettingsValue;
  verdictWords: AiSettingsValue['verdictWords'];
  vault: KeyVault;
  keyCheck: Pick<KeyCheck, 'checkSaved'>;
};

export function OwnKeysSection({ 'data-testid': testId, settings, verdictWords, vault, keyCheck }: OwnKeysSectionProps) {
  const words = useChatWords();
  const { saved, refresh } = useSavedKeys(vault, settings.providers);
  const savedProviders = settings.providers.filter((provider) => saved.masked[provider] !== undefined);

  const chooseDefault = async (provider: string): Promise<void> => {
    await vault.setDefaultProvider(provider as ProviderId);
    await refresh();
  };

  return (
    <section className="assistant-settings-section" data-testid={testId} aria-labelledby={`${testId}-title`}>
      <h3 className="assistant-settings-heading" id={`${testId}-title`}>
        {words.say('ai.keys')}
      </h3>
      <ul className="assistant-settings-keys" data-testid={`${testId}-list`} data-loaded={saved.loaded}>
        {settings.providers.map((provider) => (
          <KeyRow
            key={provider}
            data-testid={`${testId}-${provider}`}
            provider={provider}
            name={settings.providerNames[provider]}
            masked={saved.masked[provider]}
            model={saved.models[provider]}
            models={settings.keyModels[provider]}
            verdictWords={verdictWords}
            vault={vault}
            keyCheck={keyCheck}
            onSaved={refresh}
          />
        ))}
      </ul>
      {savedProviders.length > 0 ? (
        <div className="assistant-settings-row">
          <span className="assistant-settings-label">{words.say('ai.default')}</span>
          <Picker
            aria-label={words.say('ai.default-provider')}
            data-testid={`${testId}-default`}
            options={savedProviders.map((provider) => ({ value: provider, label: settings.providerNames[provider] }))}
            value={saved.defaultProvider}
            onChange={(next) => void chooseDefault(next)}
          />
        </div>
      ) : null}
    </section>
  );
}
