import type { Recognition, RecognitionMaker, RecognitionResultEvent } from './voice-devices';

export type VoiceProblem = 'blocked' | 'nothing-heard' | 'no-network' | 'no-microphone' | 'not-supported' | 'language' | 'failed';

export const VOICE_PROBLEM_TEXT: Readonly<Record<VoiceProblem, string>> = {
  blocked:
    'The microphone is blocked for this site. Allow it from the lock or settings icon beside the address, under Microphone, then press the mic again.',
  'nothing-heard': 'Nothing was heard. Press the mic and speak a little closer.',
  'no-network': "Speech needs a network connection for the browser's speech service. Check the connection, or type your message.",
  'no-microphone': 'No microphone was found. Plug one in, or type your message.',
  'not-supported': 'This browser has no built-in speech recognition. Use Chrome, Edge or Safari, or type your message.',
  language: 'The speech service does not know this language. Pick another language, or type your message.',
  failed: 'Speech recognition stopped unexpectedly. Press the mic to try again, or type your message.',
};

const ERROR_PROBLEMS: Readonly<Record<string, VoiceProblem | null>> = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'blocked',
  'no-speech': 'nothing-heard',
  network: 'no-network',
  'audio-capture': 'no-microphone',
  'language-not-supported': 'language',
  aborted: null,
};

export function problemOf(error: string): VoiceProblem | null {
  return error in ERROR_PROBLEMS ? (ERROR_PROBLEMS[error] ?? null) : 'failed';
}

export type SpeechInputOptions = {
  maker: RecognitionMaker | null;
  language: string;
  sendAfterQuietMs: number;
  onWords: (words: string) => void;
  onSend: (words: string) => void;
  onProblem: (problem: VoiceProblem) => void;
  onEnd: () => void;
};

export type SpeechInput = {
  start: () => boolean;
  stopAndSend: () => void;
  cancel: () => void;
};

function wordsOf(event: RecognitionResultEvent): string {
  let words = '';
  for (let index = 0; index < event.results.length; index += 1) {
    words += event.results[index]?.[0]?.transcript ?? '';
  }
  return words.replace(/\s+/g, ' ').trim();
}

export function createSpeechInput(options: SpeechInputOptions): SpeechInput {
  let recognition: Recognition | null = null;
  let words = '';
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let finished = true;

  const clearQuiet = (): void => {
    if (quietTimer !== undefined) clearTimeout(quietTimer);
    quietTimer = undefined;
  };

  const finish = (send: boolean, problem?: VoiceProblem): void => {
    if (finished) return;
    finished = true;
    clearQuiet();
    const current = recognition;
    recognition = null;
    if (current) {
      current.onresult = null;
      current.onerror = null;
      current.onend = null;
      if (send) current.stop();
      else current.abort();
    }
    if (problem) options.onProblem(problem);
    if (send && words !== '') options.onSend(words);
    options.onEnd();
  };

  const start = (): boolean => {
    if (!options.maker) {
      options.onProblem('not-supported');
      return false;
    }
    if (!finished) return true;
    finished = false;
    words = '';
    const next = new options.maker();
    next.lang = options.language;
    next.continuous = true;
    next.interimResults = true;
    next.onresult = (event) => {
      words = wordsOf(event);
      options.onWords(words);
      clearQuiet();
      quietTimer = setTimeout(() => finish(true), options.sendAfterQuietMs);
    };
    next.onerror = (event) => {
      const problem = problemOf(event.error);
      if (problem === null) finish(false);
      else if (problem === 'nothing-heard' && words !== '') finish(true);
      else finish(false, problem);
    };
    next.onend = () => finish(true);
    recognition = next;
    try {
      next.start();
    } catch {
      finish(false, 'failed');
      return false;
    }
    return true;
  };

  return {
    start,
    stopAndSend: () => finish(true),
    cancel: () => finish(false),
  };
}
