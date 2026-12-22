import type { ChatEvent } from '../chat-events';
import { noticeLines, parseTranslation, translatePrompt, withNoticeLines } from './notice-language';
import {
  READ_QUESTION_DEFAULTS,
  isEnglish,
  parseReading,
  readQuestionPrompt,
  type QuestionReading,
  type QuestionTurn,
  type ReadQuestionOptions,
  type StepPrompt,
} from './read-question';

export type TextStep = (prompt: StepPrompt, timeoutMs: number) => Promise<string | null>;

function timeoutOf(options: ReadQuestionOptions): number {
  const given = options.timeoutMs;
  return typeof given === 'number' && given > 0 ? given : READ_QUESTION_DEFAULTS.timeoutMs;
}

export async function withDeadline<T>(
  timeoutMs: number,
  outer: AbortSignal | undefined,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T | null> {
  if (outer?.aborted) return null;
  const controller = new AbortController();
  const stop = (): void => controller.abort();
  outer?.addEventListener('abort', stop, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      stop();
      resolve(null);
    }, timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve().then(() => work(controller.signal)).catch(() => null), late]);
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', stop);
  }
}

export async function readQuestionWith(
  step: TextStep,
  options: ReadQuestionOptions,
  messages: readonly QuestionTurn[],
): Promise<QuestionReading | null> {
  const prompt = readQuestionPrompt(options, messages);
  if (!prompt) return null;
  const text = await step(prompt, timeoutOf(options));
  return text === null ? null : parseReading(text);
}

export async function noticeInLanguage(
  step: TextStep,
  options: ReadQuestionOptions,
  events: ChatEvent[],
  reading: QuestionReading | null,
): Promise<ChatEvent[]> {
  const lines = noticeLines(events);
  if (!reading || isEnglish(reading.language) || !lines) return events;
  const text = await step(translatePrompt(reading.language, lines), timeoutOf(options));
  const translated = text === null ? null : parseTranslation(text, lines.length);
  return translated ? withNoticeLines(events, translated) : events;
}
