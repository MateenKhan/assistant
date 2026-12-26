import type { AssistantModelMessage, FilePart, ModelMessage, TextPart, ToolCallPart, ToolModelMessage } from 'ai';
import { mediaKindOf, mediaKindsOf, readsAll, type MediaKind, type ModelReads } from '../../media/media-kinds';
import type { ChatMessage, ChatWireFile } from './chat-transport';
import type { PlaceFile } from './google-files';

const INLINE_BYTES = 14_000_000;

const OFFERED = 'Shown to the person, who decides whether to apply it. What was applied is part of the present state of the app.';

const GOOGLE_TYPES: Readonly<Record<string, string>> = {
  'video/quicktime': 'video/mov',
  'video/x-msvideo': 'video/avi',
  'video/x-ms-wmv': 'video/wmv',
};

export type MessageRules = {
  provider: string;
  modelId: string;
  modelReads?: ModelReads;
  earlierFiles: number;
  actionNames: ReadonlySet<string>;
  placeFile?: PlaceFile;
  signal?: AbortSignal;
};

type Reader = Pick<MessageRules, 'provider' | 'modelId' | 'modelReads'>;

function typeOf(file: ChatWireFile): string {
  return (file.mediaType ?? file.type ?? file.blob?.type ?? '').toLowerCase().split(';')[0]!.trim();
}

function bytesOf(file: ChatWireFile): number {
  return file.blob?.size ?? Math.floor((file.data.length * 3) / 4);
}

function canRead(file: ChatWireFile, reader: Reader): boolean {
  const kind = mediaKindOf(typeOf(file));
  return kind !== null && readsAll(reader.provider, reader.modelId, [kind], reader.modelReads);
}

function lastQuestion(messages: readonly ChatMessage[]): number {
  for (let at = messages.length - 1; at >= 0; at -= 1) if (messages[at]!.role === 'user') return at;
  return -1;
}

export function filesUnreadable(messages: readonly ChatMessage[], reader: Reader): boolean {
  const files = messages[lastQuestion(messages)]?.files ?? [];
  return files.some((file) => !canRead(file, reader));
}

export function mediaWanted(messages: readonly ChatMessage[], earlierFiles: number): MediaKind[] {
  const question = lastQuestion(messages);
  for (let at = question; at >= 0; at -= 1) {
    const files = messages[at]!.files ?? [];
    if (files.length > 0 && (at === question || earlierFiles > 0)) return mediaKindsOf(files.map(typeOf));
  }
  return [];
}

function filesToSend(messages: readonly ChatMessage[], rules: MessageRules): Map<number, ChatWireFile[]> {
  const chosen = new Map<number, ChatWireFile[]>();
  const question = lastQuestion(messages);
  let earlier = rules.earlierFiles;
  for (let at = question; at >= 0; at -= 1) {
    const files = (messages[at]!.files ?? []).filter((file) => canRead(file, rules));
    if (files.length === 0) continue;
    if (at !== question) {
      if (earlier <= 0) break;
      earlier -= 1;
    }
    chosen.set(at, files);
  }
  return chosen;
}

async function partOf(file: ChatWireFile, rules: MessageRules, uploads: boolean): Promise<FilePart> {
  const type = typeOf(file);
  const mediaType = rules.provider === 'google' ? (GOOGLE_TYPES[type] ?? type) : type;
  const named = { type: 'file' as const, mediaType, ...(file.name ? { filename: file.name } : {}) };
  if (!file.blob) return { ...named, data: file.data };
  if (uploads && rules.placeFile) return { ...named, data: new URL(await rules.placeFile(file.blob, mediaType, rules.signal)) };
  return { ...named, data: new Uint8Array(await file.blob.arrayBuffer()) };
}

function withChanges(message: ChatMessage, at: number, names: ReadonlySet<string>): ModelMessage[] {
  const known = (message.changes ?? []).filter((change) => names.has(change.action));
  if (known.length === 0) return message.content === '' ? [] : [{ role: 'assistant', content: message.content }];
  const calls = known.map<ToolCallPart>((change, index) => ({
    type: 'tool-call',
    toolCallId: `earlier-${at}-${index}`,
    toolName: change.action,
    input: change.args,
  }));
  const text: TextPart[] = message.content === '' ? [] : [{ type: 'text', text: message.content }];
  const said: AssistantModelMessage = { role: 'assistant', content: [...text, ...calls] };
  const answered: ToolModelMessage = {
    role: 'tool',
    content: calls.map(({ toolCallId, toolName }) => ({ type: 'tool-result', toolCallId, toolName, output: { type: 'text', value: OFFERED } })),
  };
  return [said, answered];
}

export async function ownKeyMessages(messages: readonly ChatMessage[], rules: MessageRules): Promise<ModelMessage[]> {
  const chosen = filesToSend(messages, rules);
  const total = [...chosen.values()].flat().reduce((sum, file) => sum + bytesOf(file), 0);
  const uploads = total > INLINE_BYTES;
  const built: ModelMessage[] = [];
  for (const [at, message] of messages.entries()) {
    if (message.role === 'assistant') {
      built.push(...withChanges(message, at, rules.actionNames));
      continue;
    }
    const files = chosen.get(at);
    if (!files) {
      if (message.content !== '') built.push({ role: 'user', content: message.content });
      continue;
    }
    const text: TextPart[] = message.content === '' ? [] : [{ type: 'text', text: message.content }];
    const parts: FilePart[] = [];
    for (const file of files) parts.push(await partOf(file, rules, uploads));
    built.push({ role: 'user', content: [...text, ...parts] });
  }
  return built;
}
