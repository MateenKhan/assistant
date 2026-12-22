import type { ModelMessage, SystemModelMessage } from 'ai';
import type { ChatHistorySent, ChatNote, ChatNotePage, ChatSource } from '../../../chat-events';
import type { QuestionReading } from '../../../question/read-question';
import { fenceBriefly } from '../../fence';
import type { KnowledgeEntry } from '../../knowledge/entry';
import type { ChatTurn } from '../body';
import type { CacheLifetime, CacheRow } from './cache-rows';
import { notesTokens, sameTopic } from './compact';
import type { Decide, Decision } from './decide';
import { cutText, tokensOf, type MemorySettings } from './memory-settings';
import { notesBlock, pagesLine } from './note';
import { cutToQuestion, type SummaryOf } from './summary';

export type Exchange = { question: string; answer: string; pages: readonly ChatNotePage[] };

export type FoundCard = { entry: KnowledgeEntry; score: number };

export type PlanInput = {
  messages: readonly ChatTurn[];
  notes: readonly ChatNote[];
  reading: QuestionReading | null;
  cards: readonly FoundCard[];
  context: string;
  assumed?: string;
  fixedTokens: number;
  lastAnswerAt: number | null;
  now: number;
  modelId: string;
  cacheRow: CacheRow | null;
  settings: MemorySettings;
  decide: Decide;
  summaryOf: SummaryOf;
};

export type AnswerPlan = {
  messages: ModelMessage[];
  sources: ChatSource[];
  pages: ChatNotePage[];
  decision: Decision;
  history: { sent: ChatHistorySent; turns: number; notes: number };
  contextTokens: number;
};

export function exchangesOf(messages: readonly ChatTurn[]): { earlier: Exchange[]; question: string } {
  let last = messages.length - 1;
  while (last >= 0 && messages[last]?.role !== 'user') last -= 1;
  const earlier: Exchange[] = [];
  let open: string | null = null;
  for (const turn of messages.slice(0, Math.max(0, last))) {
    if (turn.role === 'user') open = open === null ? turn.content : `${open}\n${turn.content}`;
    else if (open !== null) {
      earlier.push({ question: open, answer: turn.content, pages: turn.pages ?? [] });
      open = null;
    }
  }
  return { earlier, question: last >= 0 ? (messages[last]?.content ?? '') : '' };
}

function exchangeTexts(exchange: Exchange): { user: string; assistant: string } {
  return { user: fenceBriefly(exchange.question), assistant: `${exchange.answer}${pagesLine(exchange.pages)}` };
}

function exchangeTokens(exchange: Exchange, settings: MemorySettings): number {
  const texts = exchangeTexts(exchange);
  return tokensOf(texts.user, settings) + tokensOf(texts.assistant, settings);
}

export function stableStart(tokens: readonly number[], settings: Pick<MemorySettings, 'turnsTokenLimit' | 'wholeTurns' | 'turnsBlock'>): number {
  const block = Math.max(1, Math.floor(settings.turnsBlock));
  const last = tokens.length - 1;
  const after = tokens.map(() => 0);
  for (let at = last; at >= 0; at -= 1) after[at] = (tokens[at] ?? 0) + (after[at + 1] ?? 0);
  const over = (from: number): boolean => tokens.length - from > settings.wholeTurns || (after[from] ?? 0) > settings.turnsTokenLimit;
  let start = 0;
  while (start + block <= last && over(start)) start += block;
  while (start < last && over(start)) start += 1;
  return start;
}

export function olderNotes(notes: readonly ChatNote[], fitting: readonly ChatNote[], kept: number): ChatNote[] {
  let end = notes.length;
  let covered = 0;
  while (end > 0 && covered + (notes[end - 1]?.joined ?? 1) <= kept) {
    covered += notes[end - 1]?.joined ?? 1;
    end -= 1;
  }
  return fitting.filter((note) => notes.indexOf(note) < end);
}

export function fittingNotes(notes: readonly ChatNote[], reading: QuestionReading | null, topic: string, perTopic: number): ChatNote[] {
  const limit = Math.max(0, perTopic);
  const picked = reading?.notes?.flatMap((number) => notes[number - 1] ?? []) ?? null;
  const chosen = picked ?? notes.filter((note) => sameTopic(note.topic, topic));
  const fallback = reading ? chosen : notes;
  return [...fallback].sort((a, b) => notes.indexOf(a) - notes.indexOf(b)).slice(-limit || fallback.length);
}

export function topicChanged(notes: readonly ChatNote[], reading: QuestionReading | null, topic: string): boolean {
  const last = notes.at(-1);
  if (!last || !reading) return false;
  if (reading.leans || sameTopic(last.topic, topic)) return false;
  return !(reading.notes ?? []).includes(notes.length);
}

function wholeBlock(card: FoundCard, question: string, settings: MemorySettings): string {
  const link = card.entry.link === undefined ? '' : `\nLink: ${card.entry.link}`;
  return `## ${card.entry.title}\n${cutToQuestion(card.entry.text, question, settings.cardChars)}${link}`;
}

function briefLine(card: FoundCard, settings: MemorySettings, summaryOf: SummaryOf): string {
  const address = card.entry.link === undefined ? '' : `${card.entry.link}, `;
  return `- ${address}${cutText(card.entry.title, settings.pageTitleChars)}: ${summaryOf(card.entry, settings)}`;
}

export function cardsBlock(cards: readonly FoundCard[], question: string, settings: MemorySettings, summaryOf: SummaryOf): string {
  if (cards.length === 0) return '';
  const whole = cards.slice(0, settings.cardsWhole).map((card) => wholeBlock(card, question, settings));
  const brief = cards.slice(settings.cardsWhole, settings.cardsWhole + settings.cardsAsSummary).map((card) => briefLine(card, settings, summaryOf));
  const others = brief.length > 0 ? `\n\nOther pages that may help, each as address, title and summary:\n${brief.join('\n')}` : '';
  return `Knowledge entries for this question:\n${fenceBriefly(`${whole.join('\n\n')}${others}`)}`;
}

function sourceOf(card: FoundCard, sent: 'whole' | 'summary'): ChatSource {
  const source: ChatSource = { id: card.entry.id, title: card.entry.title, kind: card.entry.kind, score: card.score, sent };
  if (card.entry.link !== undefined) source.link = card.entry.link;
  return source;
}

function pageOf(card: FoundCard, settings: MemorySettings, summaryOf: SummaryOf): ChatNotePage {
  return {
    address: card.entry.link ?? '',
    title: cutText(card.entry.title, settings.pageTitleChars),
    summary: summaryOf(card.entry, settings),
  };
}

function turnMessages(exchanges: readonly Exchange[], mark: { row: CacheRow; lifetime: CacheLifetime } | null): ModelMessage[] {
  const messages: ModelMessage[] = [];
  exchanges.forEach((exchange, index) => {
    const texts = exchangeTexts(exchange);
    messages.push({ role: 'user', content: texts.user });
    const marked = mark && index === exchanges.length - 1 ? { providerOptions: mark.row.mark(mark.lifetime) } : {};
    messages.push({ role: 'assistant', content: texts.assistant, ...marked });
  });
  return messages;
}

function lastPart(parts: readonly string[], question: string): ModelMessage {
  const before = parts.filter((part) => part !== '');
  return { role: 'user', content: [...before, `Question:\n${fenceBriefly(question)}`].join('\n\n') };
}

export function planAnswer(input: PlanInput, topic: string): AnswerPlan {
  const { settings } = input;
  const { earlier, question } = exchangesOf(input.messages);
  const tokens = earlier.map((exchange) => exchangeTokens(exchange, settings));
  const start = stableStart(tokens, settings);
  const kept = earlier.slice(start);
  const keptTokens = tokens.slice(start).reduce((sum, count) => sum + count, 0);
  const fitting = fittingNotes(input.notes, input.reading, topic, settings.notesPerTopic);
  const decision = input.decide({
    now: input.now,
    lastAnswerAt: input.lastAnswerAt,
    topicChanged: topicChanged(input.notes, input.reading, topic),
    leansOnLast: input.reading ? input.reading.leans === true : earlier.length > 0,
    hasNotes: input.notes.length > 0,
    fixedTokens: input.fixedTokens,
    turns: { count: kept.length, tokens: keptTokens, lastExchangeTokens: tokens.at(-1) ?? 0 },
    notesTokens: notesTokens(fitting, settings),
    cache: input.cacheRow
      ? { readTimes: input.cacheRow.readTimes(input.modelId), minTokens: input.cacheRow.minTokens(input.modelId), lifetimes: input.cacheRow.lifetimes }
      : null,
    limits: { wholeTurns: settings.wholeTurns, turnsTokenLimit: settings.turnsTokenLimit, hotMs: settings.hotMs },
  });
  const searchText = input.reading?.query ?? question;
  const shown = input.cards.slice(0, settings.cardsWhole + settings.cardsAsSummary);
  const cards = cardsBlock(shown, `${searchText} ${question}`, settings, input.summaryOf);
  const context = input.context.trim() === '' ? '' : `Page context:\n${fenceBriefly(input.context)}`;
  const assumed = assumedLine(input.assumed);
  const sources = shown.map((card, index) => sourceOf(card, index < settings.cardsWhole ? 'whole' : 'summary'));
  const pages = shown.slice(0, settings.notePages).map((card) => pageOf(card, settings, input.summaryOf));
  const base = { sources, pages, decision };
  if (decision.history === 'turns') {
    const older = olderNotes(input.notes, fitting, kept.length);
    const mark = decision.turnsMark && input.cacheRow ? { row: input.cacheRow, lifetime: decision.turnsMark } : null;
    const messages = [...turnMessages(kept, mark), lastPart([notesBlock(older, fenceBriefly), context, cards, assumed], question)];
    return { ...base, messages, history: { sent: 'whole', turns: kept.length, notes: older.length }, contextTokens: keptTokens + notesTokens(older, settings) };
  }
  if (decision.history === 'notes') {
    const lastExchange = decision.lastExchange ? earlier.slice(-1) : [];
    const messages = [...turnMessages(lastExchange, null), lastPart([notesBlock(fitting, fenceBriefly), context, cards, assumed], question)];
    const contextTokens = notesTokens(fitting, settings) + (lastExchange.length > 0 ? (tokens.at(-1) ?? 0) : 0);
    return { ...base, messages, history: { sent: 'notes', turns: lastExchange.length, notes: fitting.length }, contextTokens };
  }
  return { ...base, messages: [lastPart([context, cards, assumed], question)], history: { sent: 'none', turns: 0, notes: 0 }, contextTokens: 0 };
}

export function assumedLine(assumed: string | undefined): string {
  const text = (assumed ?? '').trim();
  return text === '' ? '' : `Assumed for this answer:\n${fenceBriefly(text)}\nSay in half a sentence what was assumed.`;
}

export function markedSystem(text: string, row: CacheRow | null, lifetime: CacheLifetime | null): string | SystemModelMessage {
  return row && lifetime ? { role: 'system', content: text, providerOptions: row.mark(lifetime) } : text;
}
