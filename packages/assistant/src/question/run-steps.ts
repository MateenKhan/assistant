import type { ChatEvent } from '../chat-events';
import { noticeLines, parseTranslation, translatePrompt, withNoticeLines } from './notice-language';
import {
  READ_QUESTION_DEFAULTS,
  isEnglish,
  parseReading,
  readQuestionPrompt,
  type QuestionReading,
  type QuestionTurn,
  type ReadFile,
  type ReadNote,
  type ReadQuestionOptions,
  type StepPrompt,
} from './read-question';

export type TextStep = (prompt: StepPrompt, timeoutMs: number) => Promise<string | null>;

export type StepEvent =
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number }
  | { type: 'length' };

export type StepCall = (prompt: StepPrompt, signal: AbortSignal) => AsyncIterable<StepEvent>;

export type StepUsage = { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number };

const BYTES_PER_TOKEN = 4;

export function estimateTokens(text: string): number {
  return Math.ceil(new TextEncoder().encode(text).length / BYTES_PER_TOKEN);
}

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

export function meteredStep(call: StepCall, outer: AbortSignal | undefined, spent: StepUsage): TextStep {
  return async (prompt, timeoutMs) => {
    const state = { sent: false, counted: false, refused: false, closed: false };
    const text = await withDeadline(timeoutMs, outer, async (signal) => {
      let told = '';
      let cut = false;
      state.sent = true;
      try {
        for await (const part of call(prompt, signal)) {
          if (part.type === 'text') told += part.delta;
          else if (part.type === 'length') cut = true;
          else if (!state.closed) {
            state.counted = true;
            spent.inputTokens += part.inputTokens;
            spent.outputTokens += part.outputTokens;
            if (part.cacheReadTokens) spent.cacheReadTokens = (spent.cacheReadTokens ?? 0) + part.cacheReadTokens;
            if (part.cacheWriteTokens) spent.cacheWriteTokens = (spent.cacheWriteTokens ?? 0) + part.cacheWriteTokens;
          }
        }
      } catch (error) {
        if (!signal.aborted) state.refused = true;
        throw error;
      }
      return cut ? null : told;
    });
    state.closed = true;
    if (text === null && state.sent && !state.counted && !state.refused) {
      spent.inputTokens += estimateTokens(`${prompt.system}\n${prompt.prompt}`);
    }
    return text;
  };
}

export async function readQuestionWith(
  step: TextStep,
  options: ReadQuestionOptions,
  messages: readonly QuestionTurn[],
  notes: readonly ReadNote[] = [],
  files: readonly ReadFile[] = [],
): Promise<QuestionReading | null> {
  const prompt = readQuestionPrompt(options, messages, notes);
  if (!prompt) return null;
  const text = await step(files.length > 0 ? { ...prompt, files } : prompt, timeoutOf(options));
  return text === null ? null : parseReading(text);
}

export async function noticeInLanguage(
  step: TextStep,
  options: ReadQuestionOptions,
  events: ChatEvent[],
  reading: QuestionReading | null,
): Promise<ChatEvent[]> {
  const lines = noticeLines(events);
  if (!reading || isEnglish(reading.language) || !lines || reading.about === 'no') return events;
  const text = await step(translatePrompt(reading.language, lines), timeoutOf(options));
  const translated = text === null ? null : parseTranslation(text, lines.length);
  return translated ? withNoticeLines(events, translated) : events;
}
