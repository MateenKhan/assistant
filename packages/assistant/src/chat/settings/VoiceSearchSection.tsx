import { useEffect, useState } from 'react';
import { useChatWords } from '../../chat-language/use-chat-words';
import { Picker } from '../../ui/Picker';
import { Toggle } from '../../ui/Toggle';
import type { ReadAloudMode, VoiceSettings } from '../../voice/voice-settings';
import { readAloudWords, type AiSettingsValue } from './ai-settings-config';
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
  const words = useChatWords();
  const readAloud = readAloudWords(words);
  const voices = useSystemVoices();
  const voice = settings.voice;
  const conversation = !voice.dictationOnly;
  const setVoice = (patch: Partial<VoiceSettings>): void => onChange({ ...settings, voice: { ...voice, ...patch } });

  return (
    <>
      {settings.sections.includes('voice') ? (
        <section className="assistant-settings-section" data-testid={`${testId}-voice`} aria-labelledby={`${testId}-voice-title`}>
          <h3 className="assistant-settings-heading" id={`${testId}-voice-title`}>
            {words.say(conversation ? 'ai.voice' : 'ai.voice-typing')}
          </h3>
          {conversation ? (
            <>
              <div className="assistant-settings-row">
                <span className="assistant-settings-label">{words.say('ai.hands-free')}</span>
                <Toggle
                  aria-label={words.say('ai.hands-free')}
                  data-testid={`${testId}-hands-free`}
                  checked={voice.handsFree}
                  onChange={(handsFree) => setVoice({ handsFree })}
                />
              </div>
              <div className="assistant-settings-row">
                <span className="assistant-settings-label">{words.say('ai.quiet')}</span>
                <Picker
                  aria-label={words.say('ai.quiet')}
                  data-testid={`${testId}-quiet`}
                  options={settings.quietChoicesMs.map((ms) => ({ value: String(ms), label: words.count('ai.seconds', ms / 1000) }))}
                  value={String(voice.sendAfterQuietMs)}
                  onChange={(next) => setVoice({ sendAfterQuietMs: Number(next) })}
                />
              </div>
              <div className="assistant-settings-row">
                <span className="assistant-settings-label">{words.say('ai.read-aloud')}</span>
                <Picker
                  aria-label={words.say('ai.read-answers')}
                  data-testid={`${testId}-read-aloud`}
                  options={Object.entries(readAloud).map(([value, label]) => ({ value, label }))}
                  value={voice.readAloud}
                  onChange={(next) => setVoice({ readAloud: next as ReadAloudMode })}
                />
              </div>
            </>
          ) : null}
          <div className="assistant-settings-row">
            <span className="assistant-settings-label">{words.say(conversation ? 'ai.language' : 'ai.spoken-language')}</span>
            <Picker
              aria-label={words.say(conversation ? 'ai.voice-language' : 'ai.spoken-language')}
              data-testid={`${testId}-language`}
              options={languageChoices(settings.languages, voice.voiceLanguage, words)}
              value={voice.voiceLanguage}
              onChange={(voiceLanguage) => setVoice({ voiceLanguage })}
            />
          </div>
          {conversation ? (
            <div className="assistant-settings-row">
              <span className="assistant-settings-label">{words.say('ai.voice-name')}</span>
              <Picker
                aria-label={words.say('ai.reading-voice')}
                data-testid={`${testId}-voice-name`}
                options={[{ value: '', label: words.say('ai.browser-voice') }, ...voices.map((name) => ({ value: name, label: name }))]}
                value={voice.voiceName}
                onChange={(voiceName) => setVoice({ voiceName })}
              />
            </div>
          ) : null}
          <p className="assistant-settings-note" data-testid={`${testId}-voice-privacy`}>
            {words.say('voice.privacy')}
          </p>
        </section>
      ) : null}
      {settings.sections.includes('search') ? (
        <section className="assistant-settings-section" data-testid={`${testId}-search`} aria-labelledby={`${testId}-search-title`}>
          <h3 className="assistant-settings-heading" id={`${testId}-search-title`}>
            {words.say('ai.search')}
          </h3>
          <div className="assistant-settings-row">
            <span className="assistant-settings-label">{words.say('ai.search-fallback')}</span>
            <Toggle
              aria-label={words.say('ai.search-fallback')}
              data-testid={`${testId}-search-fallback`}
              checked={settings.searchWhenAiCannot}
              onChange={(searchWhenAiCannot) => onChange({ ...settings, searchWhenAiCannot })}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
