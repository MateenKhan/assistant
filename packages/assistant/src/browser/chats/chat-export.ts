import { CHAT_FORMAT, CHAT_FORMAT_VERSION, type ChatFile, type SavedAnswer, type SavedChat, type SavedMessage } from './chat-format';
import { dayStamp, safeFileName } from './file-name';
import { readChatFile, type LiftContext, type ReadResult } from './lift-format';

export type ExportKind = 'md' | 'json';

export type ExportedFile = { fileName: string; mime: string; text: string };

export type ExportOptions = { now: number; allName?: string };

const MIME: Readonly<Record<ExportKind, string>> = {
  md: 'text/markdown;charset=utf-8',
  json: 'application/json;charset=utf-8',
};

const REPLACED_WORDS: Readonly<Record<string, string>> = {
  edit: 'replaced by an edit',
  retry: 'replaced by a new answer',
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

function facts(answer: SavedAnswer): string[] {
  const lines: string[] = [];
  const { tokens, seconds } = answer;
  if (tokens.in !== null || tokens.out !== null) {
    lines.push(`Tokens: in ${tokens.in ?? 0} (from cache ${tokens.cacheRead ?? 0}, to cache ${tokens.cacheWrite ?? 0}), out ${tokens.out ?? 0}`);
  }
  if (seconds.total !== null) {
    const first = seconds.firstWord === null ? '' : `first word ${seconds.firstWord.toFixed(1)} s, `;
    lines.push(`Time: ${first}in all ${seconds.total.toFixed(1)} s`);
  }
  if (answer.topic !== null) lines.push(`Topic: ${answer.topic}`);
  if (answer.question !== null) lines.push(`Search question: ${answer.question}`);
  if (answer.notice !== null) lines.push(`Notice: ${answer.notice.reason}`);
  if (answer.error !== null) lines.push(`Error: ${answer.error}`);
  if (answer.fromSavedAnswer === true) lines.push('From a saved answer');
  if (answer.withoutModel) lines.push('Understood without a model');
  if (answer.helpful !== null) lines.push(`Helpful: ${answer.helpful ? 'yes' : 'no'}${answer.helpfulNote ? ` (${answer.helpfulNote})` : ''}`);
  return lines;
}

function messageMarkdown(message: SavedMessage): string {
  const answer = message.answer;
  const model = answer?.model ? ` · ${[answer.provider, answer.model].filter(Boolean).join(' ')}` : '';
  const marks = [message.replaced ? REPLACED_WORDS[message.replaced] : null, message.stopped ? 'stopped' : null, message.editedFrom ? 'edited' : null]
    .filter(Boolean)
    .join(', ');
  const lines = [`## ${message.who === 'person' ? 'You' : 'Assistant'} · ${time(message.at)}${model}${marks ? ` · ${marks}` : ''}`, ''];
  if (message.text !== '') lines.push(message.text, '');
  if (message.attachments.length > 0) {
    lines.push(`Attachments: ${message.attachments.map((file) => `${file.name}${sizeWords(file.size)}`).join(', ')}`, '');
  }
  if (answer && answer.sources.length > 0) {
    lines.push('Sources:', ...answer.sources.map((source) => (source.address ? `- [${source.title}](${source.address})` : `- ${source.title}`)), '');
  }
  const cards = answer?.cards?.flatMap((card) => (typeof card.title === 'string' ? [`- ${card.title}`] : [])) ?? [];
  if (cards.length > 0) lines.push('Cards:', ...cards, '');
  if (answer && answer.refusals.length > 0 && message.text === '') lines.push(...answer.refusals.map((line) => `- ${line}`), '');
  if (answer?.proposal != null) lines.push('Proposed changes: see the .json export.', '');
  const details = answer ? facts(answer) : [];
  if (details.length > 0) lines.push(...details.map((line) => `> ${line}  `), '');
  return lines.join('\n');
}

export function chatMarkdown(chat: SavedChat): string {
  const head = [
    `# ${chat.title || chat.name || 'Chat'}`,
    '',
    `- Name: ${chat.name}`,
    `- Started: ${time(chat.createdAt)}`,
    `- Last used: ${time(chat.lastUsedAt)}`,
    ...(chat.topics.length > 0 ? [`- Topics: ${chat.topics.join(', ')}`] : []),
    ...(chat.language ? [`- Language: ${chat.language}`] : []),
    ...(chat.app ? [`- App: ${chat.app}${chat.appVersion ? ` ${chat.appVersion}` : ''}`] : []),
    `- Library: ${chat.libraryVersion}`,
    ...(chat.summary ? ['', chat.summary.text] : []),
    '',
  ];
  return [...head, ...chat.messages.map(messageMarkdown)].join('\n');
}

export function exportChats(chats: readonly SavedChat[], kind: ExportKind, options: ExportOptions): ExportedFile {
  const only = chats.length === 1 ? chats[0]! : null;
  const base = only ? only.name || only.title : `${options.allName ?? 'chats'}-${dayStamp(options.now)}`;
  const text =
    kind === 'json'
      ? `${JSON.stringify(chatFile(chats, options.now), null, 2)}\n`
      : chats.map(chatMarkdown).join('\n---\n\n');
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
