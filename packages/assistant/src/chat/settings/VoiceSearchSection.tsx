import { useEffect, useState } from 'react';
import { Picker } from '../../ui/Picker';
import { Toggle } from '../../ui/Toggle';
import { VOICE_PRIVACY_NOTE, type ReadAloudMode, type VoiceSettings } from '../../voice/voice-settings';
import { READ_ALOUD_WORDS, type AiSettingsValue } from './ai-settings-config';
import { languageChoices } from './voice-languages';

export type VoiceSearchSectionProps = {
  'data-testid': string;
  settings: AiSettingsValue;
  onChange: (next: AiSettingsValue) => void;
};

function useSystemVoices(): readonly string[] {
  const [names, setNames] = useState<readonly string[]>([]);
  useEffect(() => {
    const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!speech) return undefined;
    const read = (): void => setNames(speech.getVoices().map((voice) => voice.name));
    read();
    speech.addEventListener('voiceschanged', read);
    return () => speech.removeEventListener('voiceschanged', read);
  }, []);
  return names;
}

export function VoiceSearchSection({ 'data-testid': testId, settings, onChange }: VoiceSearchSectionProps) {
  const voices = useSystemVoices();
  const voice = settings.voice;
  const conversation = !voice.dictationOnly;
  const setVoice = (patch: Partial<VoiceSettings>): void => onChange({ ...settings, voice: { ...voice, ...patch } });

  return (
    <>
      <section className="assistant-settings-section" data-testid={`${testId}-voice`} aria-labelledby={`${testId}-voice-title`}>
        <h3 className="assistant-settings-heading" id={`${testId}-voice-title`}>
          {conversation ? 'Voice' : 'Voice typing'}
        </h3>
        {conversation ? (
          <>
            <div className="assistant-settings-row">
              <span className="assistant-settings-label">Hands free</span>
              <Toggle
                aria-label="Hands free"
                data-testid={`${testId}-hands-free`}
                checked={voice.handsFree}
                onChange={(handsFree) => setVoice({ handsFree })}
              />
            </div>
            <div className="assistant-settings-row">
              <span className="assistant-settings-label">Send after quiet</span>
              <Picker
                aria-label="Send after quiet"
                data-testid={`${testId}-quiet`}
                options={settings.quietChoicesMs.map((ms) => ({ value: String(ms), label: `${ms / 1000} seconds` }))}
                value={String(voice.sendAfterQuietMs)}
                onChange={(next) => setVoice({ sendAfterQuietMs: Number(next) })}
              />
            </div>
            <div className="assistant-settings-row">
              <span className="assistant-settings-label">Read aloud</span>
              <Picker
                aria-label="Read answers aloud"
                data-testid={`${testId}-read-aloud`}
                options={(Object.keys(READ_ALOUD_WORDS) as ReadAloudMode[]).map((mode) => ({ value: mode, label: READ_ALOUD_WORDS[mode] }))}
                value={voice.readAloud}
                onChange={(next) => setVoice({ readAloud: next as ReadAloudMode })}
              />
            </div>
          </>
        ) : null}
        <div className="assistant-settings-row">
          <span className="assistant-settings-label">{conversation ? 'Language' : 'Language you speak'}</span>
          <Picker
            aria-label={conversation ? 'Voice language' : 'Language you speak'}
            data-testid={`${testId}-language`}
            options={languageChoices(settings.languages, voice.voiceLanguage)}
            value={voice.voiceLanguage}
            onChange={(voiceLanguage) => setVoice({ voiceLanguage })}
          />
        </div>
        {conversation ? (
          <div className="assistant-settings-row">
            <span className="assistant-settings-label">Voice</span>
            <Picker
              aria-label="Reading voice"
              data-testid={`${testId}-voice-name`}
              options={[{ value: '', label: 'Browser default' }, ...voices.map((name) => ({ value: name, label: name }))]}
              value={voice.voiceName}
              onChange={(voiceName) => setVoice({ voiceName })}
            />
          </div>
        ) : null}
        <p className="assistant-settings-note" data-testid={`${testId}-voice-privacy`}>
          {VOICE_PRIVACY_NOTE}
        </p>
      </section>
      <section className="assistant-settings-section" data-testid={`${testId}-search`} aria-labelledby={`${testId}-search-title`}>
        <h3 className="assistant-settings-heading" id={`${testId}-search-title`}>
          Search
        </h3>
        <div className="assistant-settings-row">
          <span className="assistant-settings-label">Search the app when the AI cannot</span>
          <Toggle
            aria-label="Search the app when the AI cannot"
            data-testid={`${testId}-search-fallback`}
            checked={settings.searchWhenAiCannot}
            onChange={(searchWhenAiCannot) => onChange({ ...settings, searchWhenAiCannot })}
          />
        </div>
      </section>
    </>
  );
}
