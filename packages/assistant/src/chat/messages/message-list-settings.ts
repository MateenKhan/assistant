import { createContext, useContext, useRef } from 'react';
import type { AnswerAllows, MessageListLabels, MessageListSettings } from './message-types';

export const ANSWER_ALLOWS_ALL: AnswerAllows = { lists: true, tables: true, code: true, images: true, links: true };

export const MESSAGE_LIST_LABELS: MessageListLabels = {
  list: 'Messages',
  copyMessage: 'Copy message',
  copyCode: 'Copy code',
  copied: 'Copied',
  wrap: 'Wrap long lines',
  format: 'Format code',
  plainText: 'Text',
  showLess: 'Show fewer lines',
  showAll: (lines) => `Show all ${lines} lines`,
  lineCount: (lines) => `${lines} lines`,
  goToNewest: (unseen) => (unseen > 0 ? `Go to newest, ${unseen} new` : 'Go to newest'),
  credits: (credits) => `${credits} credits`,
  resetsAt: (time) => `Resets ${time}`,
  sources: 'Sources',
  ask: (question) => `Ask: ${question}`,
  showMore: 'Show the whole message',
  editQuestion: 'Edit and ask again',
  editField: 'Your question',
  saveEdit: 'Ask again with this text',
  cancelEdit: 'Keep the question as it was',
  answerAgain: 'Answer again',
  tryAgain: 'Try again',
  helpful: 'Helpful',
  notHelpful: 'Not helpful',
  stopped: 'Stopped before the end.',
};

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

export function resolveMessageListSettings(input: MessageListSettingsInput | undefined): MessageListSettings {
  if (!input) return MESSAGE_LIST_DEFAULTS;
  return {
    ...MESSAGE_LIST_DEFAULTS,
    ...input,
    labels: { ...MESSAGE_LIST_LABELS, ...input.labels },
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
  const kept = useRef<{ input: MessageListSettingsInput | undefined; resolved: MessageListSettings } | null>(null);
  if (!kept.current || !sameSettingsInput(kept.current.input, input)) kept.current = { input, resolved: resolveMessageListSettings(input) };
  return kept.current.resolved;
}

export const MessageSettingsContext = createContext<MessageListSettings>(MESSAGE_LIST_DEFAULTS);

export function useMessageSettings(): MessageListSettings {
  return useContext(MessageSettingsContext);
}
