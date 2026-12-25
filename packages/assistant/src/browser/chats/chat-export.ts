import { chatWords } from '../../chat-language/chat-language';
import type { Words } from '../../language/create-words';
import type { LanguageFile } from '../../language/language-file';
import { CHAT_FORMAT, CHAT_FORMAT_VERSION, type ChatFile, type SavedAnswer, type SavedChat, type SavedMessage } from './chat-format';
import { dayStamp, safeFileName } from './file-name';
import { readChatFile, type LiftContext, type ReadResult } from './lift-format';

export type ExportKind = 'md' | 'json';

export type ExportedFile = { fileName: string; mime: string; text: string };

export type ExportOptions = { now: number; allName?: string; languages?: readonly LanguageFile[] };

const MIME: Readonly<Record<ExportKind, string>> = {
  md: 'text/markdown;charset=utf-8',
  json: 'application/json;charset=utf-8',
};

const REPLACED_WORDS: Readonly<Record<string, string>> = {
  edit: 'export.edited-away',
  retry: 'export.retried-away',
};

export function chatFile(chats: readonly SavedChat[], exportedAt: number): ChatFile {
  return { format: CHAT_FORMAT, version: CHAT_FORMAT_VERSION, exportedAt, chats: [...chats] };
}

function time(at: number): string {
  return `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function sizeWords(size: number | null): string {
  if (size === null) return '';
  return size < 1024 ? ` (${size} B)` : size < 1024 * 1024 ? ` (${Math.round(size / 1024)} kB)` : ` (${(size / 1024 / 1024).toFixed(1)} MB)`;
}

function timeLine(seconds: SavedAnswer['seconds'], words: Words): string {
  const total = (seconds.total ?? 0).toFixed(1);
  return seconds.firstWord === null ? words.say('export.time', { total }) : words.say('export.time-first', { total, first: seconds.firstWord.toFixed(1) });
}

function facts(answer: SavedAnswer, words: Words): string[] {
  const lines: string[] = [];
  const { tokens, seconds } = answer;
  if (tokens.in !== null || tokens.out !== null) {
    const counts = { in: tokens.in ?? 0, fromCache: tokens.cacheRead ?? 0, toCache: tokens.cacheWrite ?? 0, out: tokens.out ?? 0 };
    lines.push(words.say('export.tokens', Object.fromEntries(Object.entries(counts).map(([name, count]) => [name, String(count)]))));
  }
  if (seconds.total !== null) lines.push(timeLine(seconds, words));
  if (answer.topic !== null) lines.push(words.say('export.topic', { topic: answer.topic }));
  if (answer.question !== null) lines.push(words.say('export.question', { question: answer.question }));
  if (answer.notice !== null) lines.push(words.say('export.notice', { reason: answer.notice.reason }));
  if (answer.error !== null) lines.push(words.say('export.error', { error: answer.error }));
  if (answer.fromSavedAnswer === true) lines.push(words.say('export.saved-answer'));
  if (answer.withoutModel) lines.push(words.say('export.without-model'));
  if (answer.helpful !== null) {
    const line = words.say(answer.helpful ? 'export.helpful' : 'export.not-helpful');
    lines.push(answer.helpfulNote ? words.say('export.with-note', { line, note: answer.helpfulNote }) : line);
  }
  return lines;
}

function messageMarkdown(message: SavedMessage, words: Words): string {
  const answer = message.answer;
  const model = answer?.model ? ` · ${[answer.provider, answer.model].filter(Boolean).join(' ')}` : '';
  const marks = [message.replaced ? REPLACED_WORDS[message.replaced] : null, message.stopped ? 'export.stopped' : null, message.editedFrom ? 'export.edited' : null]
    .flatMap((key) => (key ? [words.say(key)] : []))
    .join(', ');
  const lines = [`## ${words.say(message.who === 'person' ? 'export.you' : 'export.assistant')} · ${time(message.at)}${model}${marks ? ` · ${marks}` : ''}`, ''];
  if (message.text !== '') lines.push(message.text, '');
  if (message.attachments.length > 0) {
    lines.push(words.say('export.attachments', { files: message.attachments.map((file) => `${file.name}${sizeWords(file.size)}`).join(', ') }), '');
  }
  if (answer && answer.sources.length > 0) {
    lines.push(words.say('export.sources'), ...answer.sources.map((source) => (source.address ? `- [${source.title}](${source.address})` : `- ${source.title}`)), '');
  }
  const cards = answer?.cards?.flatMap((card) => (typeof card.title === 'string' ? [`- ${card.title}`] : [])) ?? [];
  if (cards.length > 0) lines.push(words.say('export.cards'), ...cards, '');
  if (answer && answer.refusals.length > 0 && message.text === '') lines.push(...answer.refusals.map((line) => `- ${line}`), '');
  if (answer?.proposal != null) lines.push(words.say('export.proposal'), '');
  const details = answer ? facts(answer, words) : [];
  if (details.length > 0) lines.push(...details.map((line) => `> ${line}  `), '');
  return lines.join('\n');
}

export function chatMarkdown(chat: SavedChat, words: Words = chatWords()): string {
  const head = [
    `# ${chat.title || chat.name || words.say('export.untitled')}`,
    '',
    `- ${words.say('export.name', { name: chat.name })}`,
    `- ${words.say('export.started', { time: time(chat.createdAt) })}`,
    `- ${words.say('export.last-used', { time: time(chat.lastUsedAt) })}`,
    ...(chat.topics.length > 0 ? [`- ${words.say('export.topics', { topics: chat.topics.join(', ') })}`] : []),
    ...(chat.language ? [`- ${words.say('export.language', { language: chat.language })}`] : []),
    ...(chat.app ? [`- ${words.say('export.app', { app: `${chat.app}${chat.appVersion ? ` ${chat.appVersion}` : ''}` })}`] : []),
    `- ${words.say('export.library', { version: chat.libraryVersion })}`,
    ...(chat.summary ? ['', chat.summary.text] : []),
    '',
  ];
  return [...head, ...chat.messages.map((message) => messageMarkdown(message, words))].join('\n');
}

export function exportChats(chats: readonly SavedChat[], kind: ExportKind, options: ExportOptions): ExportedFile {
  const words = chatWords(options.languages);
  const only = chats.length === 1 ? chats[0]! : null;
  const base = only ? only.name || only.title : `${options.allName ?? words.say('chats.all-name')}-${dayStamp(options.now)}`;
  const text =
    kind === 'json'
      ? `${JSON.stringify(chatFile(chats, options.now), null, 2)}\n`
      : chats.map((chat) => chatMarkdown(chat, words)).join('\n---\n\n');
  return { fileName: safeFileName(base, kind), mime: MIME[kind], text };
}

export function importChats(text: string, context: LiftContext): ReadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { chats: [], problems: ['This file is not JSON.'] };
  }
  return readChatFile(parsed, context);
}
