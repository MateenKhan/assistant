import { createContext, useContext } from 'react';
import type { MessageListLabels, MessageListSettings } from './message-types';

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
  questionPreviewChars: 1200,
  showTime: false,
  labels: MESSAGE_LIST_LABELS,
};

export type MessageListSettingsInput = Partial<Omit<MessageListSettings, 'labels'>> & {
  readonly labels?: Partial<MessageListLabels>;
};

export function resolveMessageListSettings(input: MessageListSettingsInput | undefined): MessageListSettings {
  if (!input) return MESSAGE_LIST_DEFAULTS;
  return { ...MESSAGE_LIST_DEFAULTS, ...input, labels: { ...MESSAGE_LIST_LABELS, ...input.labels } };
}

export const MessageSettingsContext = createContext<MessageListSettings>(MESSAGE_LIST_DEFAULTS);

export function useMessageSettings(): MessageListSettings {
  return useContext(MessageSettingsContext);
}
