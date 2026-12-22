import type { ChatEvent, ChatNoticeReason, ChatSource } from '../../../chat-events';
import type { KnowledgeEntry } from '../../knowledge/entry';

export const MAX_SUGGESTIONS = 3;

type NoticeInput = { appName: string; maxChars: number; sources: number; suggestions: number };

const NOTICE_TEXTS: Readonly<Record<ChatNoticeReason, (input: NoticeInput) => string>> = {
  empty: () => 'Please type a question.',
  too_long: ({ maxChars }) => `Please keep your question under ${maxChars} characters.`,
  repeat: () => 'You asked the same question a moment ago. Please rephrase it or ask something else.',
  off_topic: ({ appName, suggestions }) =>
    `I can only help with questions about ${appName}.${suggestions > 0 ? ' Try one of these:' : ''}`,
  ask_back: () => 'Which of these do you mean?',
  bad_file: () => 'That file could not be read. Please send JPG, PNG, WebP or PDF files, only a few and not too large.',
  not_found: ({ appName, sources, suggestions }) => {
    if (suggestions > 0) return `I could not find that in the ${appName} help. Did you mean one of these?`;
    return `I could not find that in the ${appName} help.${sources > 0 ? ' These are the closest pages:' : ''}`;
  },
};

export type NoticeContext = { appName: string; maxChars: number };

export function toSource(entry: KnowledgeEntry): ChatSource {
  const source: ChatSource = { id: entry.id, title: entry.title, kind: entry.kind };
  if (entry.link !== undefined) source.link = entry.link;
  return source;
}

export function noticeEvents(
  reason: ChatNoticeReason,
  context: NoticeContext,
  sources: readonly ChatSource[] = [],
  suggestions: readonly string[] = [],
): ChatEvent[] {
  const text = NOTICE_TEXTS[reason]({ ...context, sources: sources.length, suggestions: suggestions.length });
  const notice: ChatEvent =
    suggestions.length > 0 ? { type: 'notice', reason, text, suggestions: [...suggestions] } : { type: 'notice', reason, text };
  const listed: ChatEvent[] = sources.length > 0 ? [{ type: 'sources', sources: [...sources] }] : [];
  return [notice, ...listed, { type: 'done' }];
}
