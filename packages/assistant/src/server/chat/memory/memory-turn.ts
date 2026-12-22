import type { ModelMessage, SystemModelMessage } from 'ai';
import type { ChatEvent, ChatNote, ChatSource, ChatTurnEvent, ChatUsageDetails } from '../../../chat-events';
import { readQuestionPrompt, type QuestionReading, type ReadQuestionOptions } from '../../../question/read-question';
import { FENCE_RULE } from '../../fence';
import type { ChatBody } from '../body';
import type { FoundEntry } from '../grounding/create-grounding';
import { repeatKey } from '../grounding/shape-check';
import { markedSystem, planAnswer, topicChanged, type AnswerPlan } from './answer-plan';
import type { ChatMemory } from './create-memory';
import { cutText, tokensOf } from './memory-settings';
import { NOTES_RULE } from './note';
import { fingerprint, keep, savedAnswer, savedReading, type SavedAnswer } from './repeat-answers';

export type LinkName = { provider: string; model: string };

export type TurnInput = {
  memory: ChatMemory;
  body: ChatBody;
  notes: readonly ChatNote[];
  reading: QuestionReading | null;
  found: readonly FoundEntry[];
  fixed: string;
  question: string;
  link: LinkName;
  now: number;
  repeatable: boolean;
};

export type PreparedTurn = {
  system: string | SystemModelMessage;
  messages: ModelMessage[];
  sources: ChatSource[];
  plan: AnswerPlan;
  topic: string;
  answerKey: string | null;
  saved: SavedAnswer | null;
  rulesVersion: string;
};

export function memoryRules(appName: string | null, answerRules: string, scopeRule: string | null = null): string {
  const knowledge = appName === null ? [] : [`Knowledge entries for ${appName} come with each question. ${answerRules}`];
  return [...(scopeRule ? [scopeRule] : []), FENCE_RULE, NOTES_RULE, ...knowledge].join('\n');
}

function firstQuestion(body: ChatBody, notes: readonly ChatNote[]): boolean {
  return notes.length === 0 && body.messages.length === 1 && (body.context ?? '').trim() === '';
}

export async function readingKey(memory: ChatMemory, reads: ReadQuestionOptions, body: ChatBody, notes: readonly ChatNote[]): Promise<string | null> {
  if (!memory.answerStore || !firstQuestion(body, notes)) return null;
  const prompt = readQuestionPrompt(reads, body.messages);
  const question = body.messages[0]?.content ?? '';
  return prompt ? fingerprint(['reading', repeatKey(question), prompt.system]) : null;
}

export async function recallReading(memory: ChatMemory, key: string | null, now: number): Promise<QuestionReading | null> {
  if (!memory.answerStore || key === null) return null;
  return savedReading(memory.answerStore, key, now, memory.settings.repeatAnswerLifetimeMs);
}

export async function prepareTurn(input: TurnInput): Promise<PreparedTurn> {
  const { memory, body, notes, reading, link } = input;
  const { settings } = memory;
  const topic = memory.topicOf({ reading, question: input.question, found: input.found.map((card) => card.entry) }, settings);
  const row = memory.cacheRow(link.provider);
  const plan = planAnswer(
    {
      messages: body.messages,
      notes,
      reading,
      cards: input.found,
      context: body.context ?? '',
      assumed: reading?.assumed,
      fixedTokens: tokensOf(input.fixed, settings),
      lastAnswerAt: body.lastAnswerAt ?? null,
      now: input.now,
      modelId: link.model,
      cacheRow: row,
      settings,
      decide: memory.decide,
      summaryOf: memory.summaryOf,
    },
    topic,
  );
  const rulesVersion = await memory.rulesVersion(input.fixed);
  const store = memory.answerStore;
  const shown = input.found.slice(0, memory.cardCount);
  const answerKey =
    store && reading && input.repeatable && firstQuestion(body, notes)
      ? await fingerprint(['answer', reading.query, reading.language, input.fixed, link.model, ...shown.flatMap((card) => [card.entry.id, card.entry.text])])
      : null;
  const saved = store && answerKey ? await savedAnswer(store, answerKey, input.now, settings.repeatAnswerLifetimeMs) : null;
  const system = saved ? input.fixed : markedSystem(input.fixed, row, memory.fixedMark(link.provider, link.model, input.fixed, input.now));
  return { system, messages: plan.messages, sources: plan.sources, plan, topic, answerKey, saved, rulesVersion };
}

export type ClosingInput = {
  memory: ChatMemory;
  turn: PreparedTurn;
  notes: readonly ChatNote[];
  reading: QuestionReading | null;
  question: string;
  answer: string;
  now: number;
};

export function turnEvent(input: ClosingInput): ChatTurnEvent {
  const { memory, turn, notes, reading } = input;
  const { settings } = memory;
  const seen = reading?.picture ? ` (picture: ${reading.picture})` : '';
  const english = cutText(`${reading?.query ?? input.question}${seen}`, settings.noteQuestionChars);
  const note = memory.noteOf({ topic: turn.topic, question: english, answer: input.answer, pages: turn.plan.pages, at: input.now }, settings);
  const event: ChatTurnEvent = {
    type: 'turn',
    topic: turn.topic,
    question: english,
    language: reading?.language ?? 'English',
    about: reading?.about ?? 'unsure',
    note,
  };
  const named = notes.length === 0 || topicChanged(notes, reading, turn.topic);
  if (named && reading?.name) event.name = reading.name;
  if (named && reading?.title) event.title = reading.title;
  const compacted = memory.compact([...notes, note]);
  if (compacted.changed) event.notes = compacted.notes;
  return event;
}

export const ASKED_BACK = 'Asked back:';

export function askedBefore(notes: readonly ChatNote[]): boolean {
  return notes.at(-1)?.answer.startsWith(ASKED_BACK) === true;
}

export type AskedInput = {
  memory: ChatMemory;
  notes: readonly ChatNote[];
  reading: QuestionReading | null;
  question: string;
  asked: string;
  now: number;
};

export function askedBackEvent(input: AskedInput): ChatTurnEvent {
  const { memory, reading } = input;
  const { settings } = memory;
  const topic = memory.topicOf({ reading, question: input.question, found: [] }, settings);
  const english = cutText(reading?.query ?? input.question, settings.noteQuestionChars);
  const note = memory.noteOf({ topic, question: english, answer: `${ASKED_BACK} ${input.asked}`, pages: [], at: input.now }, settings);
  const compacted = memory.compact([...input.notes, note]);
  const event: ChatTurnEvent = { type: 'turn', topic, question: english, language: reading?.language ?? 'English', about: reading?.about ?? 'unsure', note };
  if (compacted.changed) event.notes = compacted.notes;
  return event;
}

export function turnDetails(memory: ChatMemory, turn: PreparedTurn): ChatUsageDetails {
  const whole = turn.plan.history.sent === 'whole';
  return {
    contextTokens: turn.plan.contextTokens,
    contextLimit: whole ? memory.settings.turnsTokenLimit : memory.settings.notesTokenLimit,
    rulesVersion: turn.rulesVersion,
    history: turn.plan.history,
  };
}

export async function keepAnswer(
  memory: ChatMemory,
  turn: PreparedTurn,
  keys: { reading: string | null },
  reading: QuestionReading | null,
  answer: string,
  link: LinkName,
  now: number,
): Promise<void> {
  const store = memory.answerStore;
  if (!store || answer.trim() === '') return;
  if (turn.answerKey) {
    await keep(store, turn.answerKey, { text: answer, sources: turn.sources, pages: turn.plan.pages, provider: link.provider, model: link.model, savedAt: now });
  }
  if (keys.reading && reading) await keep(store, keys.reading, { reading, savedAt: now });
}

export function savedEvents(input: ClosingInput, saved: SavedAnswer): ChatEvent[] {
  return [
    { type: 'sources', sources: saved.sources },
    { type: 'model', provider: saved.provider, model: saved.model },
    { type: 'text', delta: saved.text },
    turnEvent({ ...input, answer: saved.text }),
  ];
}
