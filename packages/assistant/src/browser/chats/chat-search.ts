import type { ScanVisit } from './chat-backend';
import type { ChatHead, SavedMessage } from './chat-format';
import { excerptAround, hasAllWords, searchWords } from './chat-words';

export type ChatHit = {
  chatId: string;
  name: string;
  title: string;
  where: 'name' | 'message';
  messageId?: string;
  excerpt?: string;
};

export type SearchOptions = { limit?: number; signal?: AbortSignal };

export type SearchInput = {
  query: string;
  limit: number;
  signal?: AbortSignal;
  listed: readonly ChatHead[];
  headFor: (id: string) => ChatHead | undefined;
  open: Iterable<readonly [string, { find(words: readonly string[]): SavedMessage | undefined }]>;
  isOpen: (id: string) => boolean;
  scan: (visit: ScanVisit, signal?: AbortSignal) => Promise<void>;
};

export async function searchChats(input: SearchInput): Promise<ChatHit[]> {
  const words = searchWords(input.query);
  if (words.length === 0) return [];
  const hits: ChatHit[] = [];
  const found = new Set<string>();
  const add = (head: ChatHead, message?: SavedMessage): void => {
    found.add(head.id);
    const base: ChatHit = { chatId: head.id, name: head.name, title: head.title, where: message ? 'message' : 'name' };
    hits.push(message ? { ...base, messageId: message.id, excerpt: excerptAround(message.text, words) } : base);
  };
  const listable = (id: string): ChatHead | undefined => {
    const head = input.headFor(id);
    return head && head.deletedAt === null && !found.has(id) ? head : undefined;
  };
  for (const head of input.listed) {
    if (hits.length >= input.limit) return hits;
    if (hasAllWords(`${head.name} ${head.title} ${head.topics.join(' ')}`, words)) add(head);
  }
  for (const [id, chat] of input.open) {
    if (hits.length >= input.limit) return hits;
    const head = listable(id);
    const message = head ? chat.find(words) : undefined;
    if (head && message) add(head, message);
  }
  await input.scan((chatId, message) => {
    const head = input.isOpen(chatId) ? undefined : listable(chatId);
    if (head && message.replaced === null && hasAllWords(message.text, words)) add(head, message);
    return hits.length < input.limit;
  }, input.signal);
  return hits;
}
