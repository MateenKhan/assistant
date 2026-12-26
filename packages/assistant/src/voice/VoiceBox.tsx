import { useEffect, useRef, useState } from 'react';
import { useChatWords } from '../chat-language/use-chat-words';
import { IconButton } from '../ui/IconButton';
import { SoundLine } from './SoundLine';
import type { VoiceApi } from './use-voice';
import './voice.css';

export type VoiceBoxProps = {
  voice: VoiceApi;
  barEveryMs: number;
  'data-testid': string;
};

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function VoiceBox({ voice, barEveryMs, 'data-testid': testId }: VoiceBoxProps) {
  const words = useChatWords();
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setSeconds(Math.max(0, Math.floor((Date.now() - voice.startedAt) / 1000)));
    const timer = setInterval(() => setSeconds(Math.max(0, Math.floor((Date.now() - voice.startedAt) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [voice.startedAt]);

  const wordsBox = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const box = wordsBox.current;
    if (box && voice.dictationOnly) box.scrollTop = box.scrollHeight;
  }, [voice.words, voice.dictationOnly]);

  const showBars = voice.meter === 'bars' && voice.levels !== null;

  return (
    <div
      className="assistant-voice-box"
      data-testid={testId}
      data-dictation={voice.dictationOnly || undefined}
      data-finishing={voice.finishing || undefined}
    >
      <p
        ref={wordsBox}
        className="assistant-voice-words"
        aria-live="polite"
        data-testid={`${testId}-words`}
        data-empty={voice.words === '' || undefined}
      >
        {voice.words === '' ? words.say(voice.finishing ? 'voice.finishing' : 'voice.listening') : voice.words}
      </p>
      <div className="assistant-voice-row">
        {showBars && voice.levels ? (
          <SoundLine levels={voice.levels} barEveryMs={barEveryMs} data-testid={`${testId}-line`} />
        ) : (
          <span className="assistant-voice-pulse" aria-hidden="true" data-testid={`${testId}-pulse`} />
        )}
        <span className="assistant-voice-timer" data-testid={`${testId}-timer`}>
          {clock(seconds)}
        </span>
        <IconButton
          icon="close"
          aria-label={words.say(voice.dictationOnly ? 'voice.discard' : 'voice.cancel')}
          data-testid={`${testId}-cancel`}
          onPress={voice.cancel}
        />
        {voice.dictationOnly ? (
          <IconButton
            icon="check"
            tone="accent"
            aria-label={words.say('voice.add')}
            disabledReason={voice.finishing ? words.say('voice.finishing-words') : undefined}
            data-testid={`${testId}-accept`}
            onPress={voice.stopAndSend}
          />
        ) : (
          <IconButton icon="send" tone="accent" aria-label={words.say('voice.send')} data-testid={`${testId}-send`} onPress={voice.stopAndSend} />
        )}
      </div>
      <p className="assistant-voice-note" data-testid={`${testId}-note`}>
        {words.say('voice.privacy')}
      </p>
    </div>
  );
}
