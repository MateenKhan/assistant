import type { ChatNotePage, ChatSource } from '../../../chat-events';
import type { QuestionReading } from '../../../question/read-question';

export type SavedAnswer = {
  text: string;
  sources: ChatSource[];
  pages: ChatNotePage[];
  provider: string;
  model: string;
  savedAt: number;
};

export type SavedReading = { reading: QuestionReading; savedAt: number };

export interface AnswerStore {
  get(key: string): Promise<unknown> | unknown;
  set(key: string, value: unknown): Promise<void> | void;
  delete?(key: string): Promise<void> | void;
}

export function createMemoryAnswerStore(maxEntries: number): AnswerStore {
  const rows = new Map<string, unknown>();
  return {
    get(key) {
      const found = rows.get(key);
      if (found === undefined) return null;
      rows.delete(key);
      rows.set(key, found);
      return found;
    },
    set(key, value) {
      rows.delete(key);
      rows.set(key, value);
      while (rows.size > Math.max(1, maxEntries)) {
        const oldest = rows.keys().next().value;
        if (oldest === undefined) break;
        rows.delete(oldest);
      }
    },
    delete(key) {
      rows.delete(key);
    },
  };
}

export async function fingerprint(parts: readonly string[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function fresh(value: unknown, now: number, lifetimeMs: number): value is { savedAt: number } {
  return isRecord(value) && typeof value.savedAt === 'number' && now - value.savedAt < lifetimeMs && now >= value.savedAt;
}

export async function savedAnswer(store: AnswerStore, key: string, now: number, lifetimeMs: number): Promise<SavedAnswer | null> {
  try {
    const found = await store.get(key);
    if (!fresh(found, now, lifetimeMs)) return null;
    const answer = found as Partial<SavedAnswer>;
    return typeof answer.text === 'string' && Array.isArray(answer.sources) && Array.isArray(answer.pages) ? (found as SavedAnswer) : null;
  } catch {
    return null;
  }
}

export async function savedReading(store: AnswerStore, key: string, now: number, lifetimeMs: number): Promise<QuestionReading | null> {
  try {
    const found = await store.get(key);
    if (!fresh(found, now, lifetimeMs)) return null;
    const reading = (found as Partial<SavedReading>).reading;
    return isRecord(reading) && typeof reading.query === 'string' && typeof reading.language === 'string' ? (reading as QuestionReading) : null;
  } catch {
    return null;
  }
}

export async function keep(store: AnswerStore, key: string, value: SavedAnswer | SavedReading): Promise<void> {
  try {
    await store.set(key, value);
  } catch {
    return;
  }
}
