import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../ui/IconButton';
import { SoundLine } from './SoundLine';
import type { VoiceApi } from './use-voice';
import { VOICE_PRIVACY_NOTE } from './voice-settings';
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
        {voice.words === '' ? (voice.finishing ? 'Finishing' : 'Listening') : voice.words}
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
          aria-label={voice.dictationOnly ? 'Cancel, discard these words' : 'Cancel, send nothing'}
          data-testid={`${testId}-cancel`}
          onPress={voice.cancel}
        />
        {voice.dictationOnly ? (
          <IconButton
            icon="check"
            tone="accent"
            aria-label="Stop and add to your message"
            disabledReason={voice.finishing ? 'Finishing the last words' : undefined}
            data-testid={`${testId}-accept`}
            onPress={voice.stopAndSend}
          />
        ) : (
          <IconButton icon="send" tone="accent" aria-label="Stop and send" data-testid={`${testId}-send`} onPress={voice.stopAndSend} />
        )}
      </div>
      <p className="assistant-voice-note" data-testid={`${testId}-note`}>
        {VOICE_PRIVACY_NOTE}
      </p>
    </div>
  );
}
