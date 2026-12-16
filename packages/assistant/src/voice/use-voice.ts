import { useCallback, useEffect, useRef, useState } from 'react';
import { createMicLevels, type MicLevels } from './mic-levels';
import { readAloud } from './read-aloud';
import { createSpeechInput, type SpeechInput, type VoiceProblem } from './speech-input';
import type { VoiceDevices } from './voice-devices';
import { languageOf, type VoiceSettings } from './voice-settings';

export type VoicePhase = 'idle' | 'listening' | 'speaking';

export type MeterState = 'pending' | 'bars' | 'pulse';

export type VoiceApi = {
  phase: VoicePhase;
  words: string;
  problem: VoiceProblem | null;
  meter: MeterState;
  levels: MicLevels | null;
  startedAt: number;
  supported: boolean;
  listen: () => void;
  stopAndSend: () => void;
  cancel: () => void;
  speak: (text: string, then?: () => void) => void;
  stopSpeaking: () => void;
};

export function useVoice(settings: VoiceSettings, devices: VoiceDevices, onSend: (words: string) => void): VoiceApi {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [words, setWords] = useState('');
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const [meter, setMeter] = useState<MeterState>('pending');
  const [levels, setLevels] = useState<MicLevels | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const live = useRef({ settings, devices, onSend });
  live.current = { settings, devices, onSend };
  const input = useRef<SpeechInput | null>(null);
  const levelsRef = useRef<MicLevels | null>(null);
  const stopReading = useRef<(() => void) | null>(null);

  const releaseLevels = useCallback((): void => {
    levelsRef.current?.release();
    levelsRef.current = null;
    setLevels(null);
  }, []);

  const stopSpeaking = useCallback((): void => {
    stopReading.current?.();
    stopReading.current = null;
    setPhase((current) => (current === 'speaking' ? 'idle' : current));
  }, []);

  const listen = useCallback((): void => {
    stopSpeaking();
    input.current?.cancel();
    const { settings: now, devices: kit } = live.current;
    setProblem(null);
    setWords('');
    const next = createSpeechInput({
      maker: kit.recognition,
      language: languageOf(now),
      sendAfterQuietMs: now.sendAfterQuietMs,
      onWords: setWords,
      onSend: (spoken) => live.current.onSend(spoken),
      onProblem: setProblem,
      onEnd: () => {
        if (input.current === next) input.current = null;
        releaseLevels();
        setWords('');
        setPhase('idle');
      },
    });
    input.current = next;
    if (!next.start()) return;
    setPhase('listening');
    setStartedAt(Date.now());
    setMeter('pending');
    const opened = createMicLevels(kit);
    levelsRef.current = opened;
    setLevels(opened);
    void opened.open().then((ok) => {
      if (levelsRef.current === opened) setMeter(ok ? 'bars' : 'pulse');
    });
  }, [releaseLevels, stopSpeaking]);

  const speak = useCallback(
    (text: string, then?: () => void): void => {
      stopSpeaking();
      const { settings: now, devices: kit } = live.current;
      const stop = readAloud({
        devices: kit,
        text,
        codeNote: now.codeNote,
        language: languageOf(now),
        voiceName: now.voiceName,
        onDone: () => {
          stopReading.current = null;
          setPhase('idle');
          then?.();
        },
      });
      if (!stop) {
        then?.();
        return;
      }
      stopReading.current = stop;
      setPhase('speaking');
    },
    [stopSpeaking],
  );

  useEffect(
    () => () => {
      input.current?.cancel();
      input.current = null;
      levelsRef.current?.release();
      levelsRef.current = null;
      stopReading.current?.();
      stopReading.current = null;
    },
    [],
  );

  return {
    phase,
    words,
    problem,
    meter,
    levels,
    startedAt,
    supported: devices.recognition !== null,
    listen,
    stopAndSend: () => input.current?.stopAndSend(),
    cancel: () => input.current?.cancel(),
    speak,
    stopSpeaking,
  };
}
