import type { FilePart, ModelMessage, TextPart } from 'ai';

export type ChatFileType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export type ChatFile = { name: string; mediaType: ChatFileType; data: string };

export interface ChatFileLimits {
  maxFiles: number;
  maxBytes: number;
}

export const CHAT_FILE_DEFAULTS: Readonly<ChatFileLimits> = { maxFiles: 4, maxBytes: 4_000_000 };

export type FileProblem = 'too_many' | 'too_large' | 'unknown_type' | 'bad_data';

export type FilesRead = { kind: 'ok'; files: ChatFile[] } | { kind: 'problem'; problem: FileProblem };

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const HEAD_CHARS = 24;
const MAX_NAME_CHARS = 120;

type Sniff = { type: ChatFileType; fits: (head: Uint8Array) => boolean };

function startsWith(head: Uint8Array, bytes: readonly number[], at = 0): boolean {
  return bytes.every((byte, index) => head[at + index] === byte);
}

const SNIFFS: readonly Sniff[] = [
  { type: 'image/jpeg', fits: (head) => startsWith(head, [0xff, 0xd8, 0xff]) },
  { type: 'image/png', fits: (head) => startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { type: 'image/webp', fits: (head) => startsWith(head, [0x52, 0x49, 0x46, 0x46]) && startsWith(head, [0x57, 0x45, 0x42, 0x50], 8) },
  { type: 'application/pdf', fits: (head) => startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
];

function headOf(data: string): Uint8Array | null {
  try {
    const text = globalThis.atob(data.slice(0, HEAD_CHARS));
    return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
  } catch {
    return null;
  }
}

function bytesOf(data: string): number {
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.floor((data.length * 3) / 4) - padding;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readFile(value: unknown, limits: ChatFileLimits): ChatFile | FileProblem {
  if (!isRecord(value) || typeof value.data !== 'string' || value.data === '') return 'bad_data';
  const data = value.data;
  if (bytesOf(data) > limits.maxBytes) return 'too_large';
  if (data.length % 4 !== 0 || !BASE64.test(data)) return 'bad_data';
  const head = headOf(data);
  if (!head) return 'bad_data';
  const found = SNIFFS.find((sniff) => sniff.fits(head));
  if (!found) return 'unknown_type';
  const name = typeof value.name === 'string' ? value.name.replace(/[\r\n]/g, ' ').slice(0, MAX_NAME_CHARS) : '';
  return { name, mediaType: found.type, data };
}

export function readFiles(raw: unknown, limits: ChatFileLimits): FilesRead {
  if (raw === undefined) return { kind: 'ok', files: [] };
  if (!Array.isArray(raw)) return { kind: 'problem', problem: 'bad_data' };
  if (raw.length > limits.maxFiles) return { kind: 'problem', problem: 'too_many' };
  const files: ChatFile[] = [];
  for (const item of raw) {
    const file = readFile(item, limits);
    if (typeof file === 'string') return { kind: 'problem', problem: file };
    files.push(file);
  }
  return { kind: 'ok', files };
}

export function fileParts(files: readonly ChatFile[]): FilePart[] {
  return files.map((file) => ({ type: 'file', data: file.data, mediaType: file.mediaType }));
}

export function withFiles(messages: ModelMessage[], files: readonly ChatFile[]): ModelMessage[] {
  if (files.length === 0) return messages;
  let last = messages.length - 1;
  while (last >= 0 && messages[last]?.role !== 'user') last -= 1;
  return messages.map((message, index) => {
    if (index !== last || message.role !== 'user') return message;
    const words = typeof message.content === 'string' ? message.content : '';
    const text: TextPart[] = words.trim() === '' ? [] : [{ type: 'text', text: words }];
    const kept = typeof message.content === 'string' ? [] : message.content;
    return { ...message, content: [...text, ...kept, ...fileParts(files)] };
  });
}
