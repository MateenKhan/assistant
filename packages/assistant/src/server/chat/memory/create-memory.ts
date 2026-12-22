import type { ChatNote } from '../../../chat-events';
import type { QuestionReading, ReadMemory, ReadNote } from '../../../question/read-question';
import type { KnowledgeEntry } from '../../knowledge/entry';
import { CACHE_ROWS, findCacheRow, type CacheLifetime, type CacheRow } from './cache-rows';
import { compactNotes, type Compacted } from './compact';
import { HISTORY_RULES, fixedMark, type Decide } from './decide';
import { MEMORY_DEFAULTS, cutText, tokensOf, type MemorySettings } from './memory-settings';
import { cleanNotes, noteOf as defaultNoteOf, type NoteOf } from './note';
import { createMemoryAnswerStore, fingerprint, type AnswerStore } from './repeat-answers';
import { summaryOf as defaultSummaryOf, type SummaryOf } from './summary';

export type TopicInput = { reading: QuestionReading | null; question: string; found: readonly KnowledgeEntry[] };

export type TopicOf = (input: TopicInput, settings: MemorySettings) => string;

export interface MemoryOptions {
  settings?: Partial<MemorySettings>;
  topicOf?: TopicOf;
  summaryOf?: SummaryOf;
  noteOf?: NoteOf;
  decide?: Decide;
  answerStore?: AnswerStore | false;
  cacheRows?: readonly CacheRow[];
}

export interface ChatMemory {
  readonly settings: MemorySettings;
  readonly readMemory: ReadMemory;
  readonly cardCount: number;
  readonly answerStore: AnswerStore | null;
  readonly topicOf: TopicOf;
  readonly summaryOf: SummaryOf;
  readonly noteOf: NoteOf;
  readonly decide: Decide;
  notesOf(raw: unknown): ChatNote[];
  readNotes(notes: readonly ChatNote[]): ReadNote[];
  compact(notes: readonly ChatNote[]): Compacted;
  cacheRow(provider: string): CacheRow | null;
  fixedMark(provider: string, modelId: string, text: string, now: number): CacheLifetime | null;
  rulesVersion(text: string): Promise<string>;
}

const VERSION_CHARS = 12;
const MAX_VERSIONS = 50;

export function topicOf(input: TopicInput, settings: MemorySettings): string {
  return cutText(input.reading?.topic ?? input.reading?.query ?? input.question, settings.topicChars);
}

export function createMemory(options: MemoryOptions): ChatMemory {
  const settings: MemorySettings = { ...MEMORY_DEFAULTS, ...options.settings };
  const rows = options.cacheRows ?? CACHE_ROWS;
  const lastUse = new Map<string, number>();
  const versions = new Map<string, string>();
  const store =
    options.answerStore === false || !settings.repeatAnswers
      ? null
      : (options.answerStore ?? createMemoryAnswerStore(settings.repeatAnswerEntries));
  return {
    settings,
    readMemory: { nameWords: settings.nameWords, titleWords: settings.titleWords },
    cardCount: settings.cardsWhole + settings.cardsAsSummary,
    answerStore: store,
    topicOf: options.topicOf ?? topicOf,
    summaryOf: options.summaryOf ?? defaultSummaryOf,
    noteOf: options.noteOf ?? defaultNoteOf,
    decide: options.decide ?? HISTORY_RULES[settings.historyRule],
    notesOf: (raw) => cleanNotes(raw, settings),
    readNotes: (notes) => notes.map((note) => ({ topic: note.topic, question: note.question })),
    compact: (notes) => compactNotes(notes, settings),
    cacheRow: (provider) => findCacheRow(rows, provider),
    fixedMark(provider, modelId, text, now) {
      const row = findCacheRow(rows, provider);
      if (!row) return null;
      const key = `${provider}\n${modelId}\n${text.length}\n${text.slice(0, 200)}`;
      const last = lastUse.get(key);
      if (lastUse.size >= MAX_VERSIONS) lastUse.clear();
      lastUse.set(key, now);
      return fixedMark({
        fixedTokens: tokensOf(text, settings),
        gapMs: last === undefined ? null : now - last,
        cache: { readTimes: row.readTimes(modelId), minTokens: row.minTokens(modelId), lifetimes: row.lifetimes },
      });
    },
    async rulesVersion(text) {
      const known = versions.get(text);
      if (known) return known;
      const version = (await fingerprint([text])).slice(0, VERSION_CHARS);
      if (versions.size >= MAX_VERSIONS) versions.clear();
      versions.set(text, version);
      return version;
    },
  };
}
