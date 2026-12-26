import { useCallback, useEffect, useRef, useState } from 'react';
import { createDictation, type Dictation } from './dictation';
import { createMicLevels, type MicLevels } from './mic-levels';
import { readAloud } from './read-aloud';
import { createSpeechInput, type SpeechInput, type VoiceProblem } from './speech-input';
import { recognitionRepeatsPhrases, type VoiceDevices } from './voice-devices';
import { dictationMaxMsOf, isDictationOnly, languageOf, type VoiceSettings } from './voice-settings';

type VoiceInput = SpeechInput & Partial<Pick<Dictation, 'keepNow'>>;

export type VoicePhase = 'idle' | 'listening' | 'speaking';

export type MeterState = 'pending' | 'bars' | 'pulse';

export type VoiceApi = {
  phase: VoicePhase;
  dictationOnly: boolean;
  finishing: boolean;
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
  const [finishing, setFinishing] = useState(false);
  const [words, setWords] = useState('');
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const [meter, setMeter] = useState<MeterState>('pending');
  const [levels, setLevels] = useState<MicLevels | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const dictationOnly = isDictationOnly(settings);
  const live = useRef({ settings, devices, onSend, dictationOnly });
  live.current = { settings, devices, onSend, dictationOnly };
  const input = useRef<VoiceInput | null>(null);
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
    const { settings: now, devices: kit, dictationOnly: dictating } = live.current;
    if (dictating && input.current?.keepNow) return;
    stopSpeaking();
    input.current?.cancel();
    setProblem(null);
    setWords('');
    setFinishing(false);
    const isCurrent = (): boolean => input.current === next;
    const isSameMode = (): boolean => isCurrent() && live.current.dictationOnly === dictating;
    const shared = {
      maker: kit.recognition,
      language: languageOf(now),
      onWords: (heard: string): void => {
        if (isSameMode()) setWords(heard);
      },
      onSend: (spoken: string): void => {
        if (isSameMode()) live.current.onSend(spoken);
      },
      onProblem: (found: VoiceProblem): void => {
        if (isSameMode()) setProblem(found);
      },
      onEnd: (): void => {
        if (!isCurrent()) return;
        input.current = null;
        releaseLevels();
        setWords('');
        setFinishing(false);
        setPhase('idle');
      },
    };
    const next: VoiceInput = dictating
      ? createDictation({
          ...shared,
          repeatsPhrases: recognitionRepeatsPhrases(),
          maxMs: dictationMaxMsOf(now),
          onFinishing: () => {
            if (isSameMode()) setFinishing(true);
          },
        })
      : createSpeechInput({ ...shared, sendAfterQuietMs: now.sendAfterQuietMs });
    input.current = next;
    if (!next.start()) {
      input.current = null;
      return;
    }
    setPhase('listening');
    setStartedAt(Date.now());
    if (dictating) {
      setMeter('pulse');
      return;
    }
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
      const { settings: now, devices: kit, dictationOnly: dictating } = live.current;
      if (dictating && input.current) return;
      stopSpeaking();
      const stop = readAloud({
        devices: kit,
        text,
        codeNote: now.codeNote,
        language: languageOf(now),
        voiceName: now.voiceName,
        onDone: () => {
          stopReading.current = null;
          setPhase('idle');
          if (live.current.dictationOnly === dictating) then?.();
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

  useEffect(() => () => input.current?.cancel(), [dictationOnly]);

  useEffect(() => {
    if (!dictationOnly || phase !== 'listening') return undefined;
    const keepWhenHidden = (): void => {
      if (document.visibilityState === 'hidden') input.current?.keepNow?.();
    };
    const cancelOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !input.current?.keepNow) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      input.current.cancel();
    };
    keepWhenHidden();
    document.addEventListener('visibilitychange', keepWhenHidden);
    window.addEventListener('keydown', cancelOnEscape, true);
    return () => {
      document.removeEventListener('visibilitychange', keepWhenHidden);
      window.removeEventListener('keydown', cancelOnEscape, true);
    };
  }, [dictationOnly, phase]);

  return {
    phase,
    dictationOnly,
    finishing,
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
