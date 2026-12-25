import { createContext, useContext, useMemo, useRef } from 'react';
import { chatWords, CHAT_ENGLISH } from '../../chat-language/chat-language';
import { useChatWords } from '../../chat-language/use-chat-words';
import type { Words } from '../../language/create-words';
import { changedOnly, labelsOf } from '../../language/labels-of';
import { useLanguages } from '../../language/language-context';
import type { AnswerAllows, MessageListLabels, MessageListSettings } from './message-types';

export const ANSWER_ALLOWS_ALL: AnswerAllows = { lists: true, tables: true, code: true, images: true, links: true };

export const messageListLabels = labelsOf<MessageListLabels>('message', CHAT_ENGLISH, {
  showAll: (words, key) => (lines) => words.count(key, lines),
  lineCount: (words, key) => (lines) => words.count(key, lines),
  goToNewest: (words, key) => (unseen) => words.count(key, Math.max(0, unseen)),
  credits: (words, key) => (credits) => words.count(key, credits, { count: String(credits) }),
  resetsAt: (words, key) => (time) => words.say(key, { time }),
  ask: (words, key) => (question) => words.say(key, { question }),
});

export const MESSAGE_LIST_LABELS: MessageListLabels = messageListLabels(chatWords());

export const MESSAGE_LIST_DEFAULTS: MessageListSettings = {
  codeLanguages: ['typescript', 'javascript', 'tsx', 'json', 'css', 'html', 'java', 'sql', 'markdown', 'shell'],
  codeWrap: true,
  codeFoldLines: 20,
  userFoldLines: 12,
  formatters: {},
  clipboard: null,
  copiedMs: 1500,
  bottomSlackPx: 24,
  rowSizeGuess: '6rem',
  showModelLine: true,
  locale: undefined,
  resetTimeFormat: { dateStyle: 'medium', timeStyle: 'short' },
  look: 'classic',
  answerAllows: ANSWER_ALLOWS_ALL,
  questionPreviewChars: 1200,
  showTime: false,
  labels: MESSAGE_LIST_LABELS,
};

export type MessageListSettingsInput = Partial<Omit<MessageListSettings, 'labels' | 'answerAllows'>> & {
  readonly labels?: Partial<MessageListLabels>;
  readonly answerAllows?: Partial<AnswerAllows>;
};

export function resolveMessageListSettings(input: MessageListSettingsInput = {}, words: Words = chatWords(), locale?: string): MessageListSettings {
  return {
    ...MESSAGE_LIST_DEFAULTS,
    ...input,
    locale: input.locale ?? locale,
    labels: { ...messageListLabels(words), ...changedOnly(input.labels ?? {}, MESSAGE_LIST_LABELS) },
    answerAllows: input.answerAllows ? { ...ANSWER_ALLOWS_ALL, ...input.answerAllows } : ANSWER_ALLOWS_ALL,
  };
}

function sameParts(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const one = a as Record<string, unknown>;
  const other = b as Record<string, unknown>;
  const keys = Object.keys(one);
  return keys.length === Object.keys(other).length && keys.every((key) => Object.is(one[key], other[key]));
}

export function sameSettingsInput(a: MessageListSettingsInput | undefined, b: MessageListSettingsInput | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const one = a as Record<string, unknown>;
  const other = b as Record<string, unknown>;
  const keys = Object.keys(one);
  return keys.length === Object.keys(other).length && keys.every((key) => sameParts(one[key], other[key]));
}

export function useResolvedSettings(input: MessageListSettingsInput | undefined): MessageListSettings {
  const words = useChatWords();
  const locale = useLanguages()[0]?.language;
  const kept = useRef<{ input: MessageListSettingsInput | undefined; words: Words; resolved: MessageListSettings } | null>(null);
  if (!kept.current || kept.current.words !== words || !sameSettingsInput(kept.current.input, input)) {
    kept.current = { input, words, resolved: resolveMessageListSettings(input, words, locale) };
  }
  return kept.current.resolved;
}

export const MessageSettingsContext = createContext<MessageListSettings | null>(null);

export function useMessageSettings(): MessageListSettings {
  const given = useContext(MessageSettingsContext);
  const words = useChatWords();
  const locale = useLanguages()[0]?.language;
  return useMemo(() => given ?? resolveMessageListSettings({}, words, locale), [given, words, locale]);
}
