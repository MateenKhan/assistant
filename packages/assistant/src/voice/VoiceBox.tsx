import { useEffect, useState } from 'react';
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

  const showBars = voice.meter === 'bars' && voice.levels !== null;

  return (
    <div className="assistant-voice-box" data-testid={testId}>
      <p className="assistant-voice-words" aria-live="polite" data-testid={`${testId}-words`} data-empty={voice.words === '' || undefined}>
        {voice.words === '' ? 'Listening' : voice.words}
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
        <IconButton icon="close" aria-label="Cancel, send nothing" data-testid={`${testId}-cancel`} onPress={voice.cancel} />
        <IconButton icon="send" tone="accent" aria-label="Stop and send" data-testid={`${testId}-send`} onPress={voice.stopAndSend} />
      </div>
      <p className="assistant-voice-note" data-testid={`${testId}-note`}>
        {VOICE_PRIVACY_NOTE}
      </p>
    </div>
  );
}
