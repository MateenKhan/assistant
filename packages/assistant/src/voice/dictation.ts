import { dictatedWords } from './dictation-words';
import { problemOf, type SpeechInput, type SpeechInputOptions, type VoiceProblem } from './speech-input';
import type { Recognition } from './voice-devices';

const LATE_WORDS_MS = 2500;

export type DictationOptions = Omit<SpeechInputOptions, 'sendAfterQuietMs'> & {
  repeatsPhrases: boolean;
  maxMs: number;
  onFinishing: () => void;
};

export type Dictation = SpeechInput & { keepNow: () => void };

export function createDictation(options: DictationOptions): Dictation {
  let recognition: Recognition | null = null;
  let words = '';
  let stopping = false;
  let over = true;
  let lateTimer: ReturnType<typeof setTimeout> | undefined;
  let limitTimer: ReturnType<typeof setTimeout> | undefined;

  const release = (): void => {
    const current = recognition;
    recognition = null;
    if (!current) return;
    current.onresult = null;
    current.onerror = null;
    current.onend = null;
    try {
      current.abort();
    } catch {
      return;
    }
  };

  const finish = (keep: boolean, problem: VoiceProblem | null): void => {
    if (over) return;
    over = true;
    clearTimeout(limitTimer);
    clearTimeout(lateTimer);
    release();
    if (problem) options.onProblem(problem);
    if (keep && words !== '') options.onSend(words);
    options.onEnd();
  };

  const finishHeard = (): void => finish(true, words === '' ? 'nothing-heard' : null);

  const stopAndSend = (): void => {
    if (over || stopping) return;
    stopping = true;
    clearTimeout(limitTimer);
    options.onFinishing();
    lateTimer = setTimeout(finishHeard, LATE_WORDS_MS);
    try {
      recognition?.stop();
    } catch {
      finishHeard();
    }
  };

  const start = (): boolean => {
    if (!options.maker) {
      options.onProblem('not-supported');
      return false;
    }
    if (!over) return true;
    over = false;
    stopping = false;
    words = '';
    try {
      const next = new options.maker();
      recognition = next;
      next.lang = options.language;
      next.continuous = true;
      next.interimResults = true;
      next.onresult = (event) => {
        if (recognition !== next) return;
        words = dictatedWords(event.results, options.language, options.repeatsPhrases) || words;
        options.onWords(words);
      };
      next.onerror = (event) => {
        if (recognition !== next) return;
        const problem = problemOf(event.error);
        finish(true, problem === 'nothing-heard' && words !== '' ? null : problem);
      };
      next.onend = () => {
        if (recognition === next) finishHeard();
      };
      limitTimer = setTimeout(stopAndSend, options.maxMs);
      next.start();
    } catch {
      finish(false, 'failed');
      return false;
    }
    return !over;
  };

  return {
    start,
    stopAndSend,
    cancel: () => finish(false, null),
    keepNow: () => finish(true, null),
  };
}
