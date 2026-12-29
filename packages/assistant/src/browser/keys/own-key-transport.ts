import type { LanguageModel, ModelMessage, ToolSet } from 'ai';
import { eventForCalls } from '../../actions/action-event';
import { errorReset, providerLimits, type ProviderLimit } from '../../provider-usage';
import { bindSelection, readSelection, selectedRows, selectionPrompt } from '../../actions/selection';
import { resolveActionSettings } from '../../actions/action-rows';
import type { ActionRow, ActionSettings, ToolCall } from '../../actions/action-types';
import { renderActionsPrompt } from '../../actions/prompt-section';
import type { AnswerCard, CardDevice } from '../../card-data/answer-card';
import type { CardMaker } from '../../card-data/card-maker';
import { deviceByPointer } from '../../card-data/device-by-pointer';
import { joinCards, makeCardsPrompt, makeCardsSettings, pagesOf, type MakeCardsOptions, type MakeCardsSettings } from '../../card-data/made-cards';
import type { ChatCard } from '../../chat-events';
import type { ModelReads } from '../../media/media-kinds';
import type { QuestionReading, ReadQuestionOptions } from '../../question/read-question';
import { meteredStep, noticeInLanguage, readQuestionWith, type StepEvent, type TextStep } from '../../question/run-steps';
import { MODEL_CALL_OPTIONS, stepCallSettings, type CallOptions } from '../../question/step-call';
import type { Ground, GroundGate, GroundingReply } from '../transport/server-grounding';
import type { BrowserModel, BrowserModelFactory } from './browser-models';
import type { ChatErrorCode, ChatEvent, ChatMessage, ChatTransport, SendOptions } from './chat-transport';
import { failureKind } from './failure-kind';
import { filesUnreadable, mediaWanted, ownKeyMessages } from './own-key-messages';
import { assertProviderId, type ProviderId } from './providers';

export type StreamPart =
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number; limits?: ProviderLimit[] }
  | { type: 'tool-call'; call: ToolCall }
  | { type: 'length' }
  | { type: 'error'; error: unknown };

export type { CallOptions } from '../../question/step-call';
export { MODEL_CALL_OPTIONS } from '../../question/step-call';

export type StreamRequest = {
  model: LanguageModel;
  messages: ModelMessage[];
  system?: string;
  tools?: ToolSet;
  maxOutputTokens?: number;
  providerOptions?: CallOptions;
  abortSignal?: AbortSignal;
};

export type StreamRunner = (request: StreamRequest) => AsyncIterable<StreamPart>;

export type { CardDevice };

export type OwnKeyActions = { rows: readonly ActionRow[]; settings?: Partial<ActionSettings> };

export type OwnKeyTransportSettings = {
  system?: string | (() => string);
  actions?: OwnKeyActions;
  modelReads?: ModelReads;
  earlierFiles?: number;
  maxOutputTokens?: number;
  run?: StreamRunner;
  ground?: Ground;
  withoutKey?: 'ask' | 'cards';
  device?: () => CardDevice;
  readQuestion?: ReadQuestionOptions;
  makeCards?: MakeCardsOptions | true;
};

type Spent = { inputTokens: number; outputTokens: number };

type Chosen = Pick<BrowserModel, 'model' | 'modelId'>;

const EARLIER_FILES = 1;

export function cardMarkdown(card: ChatCard, device: CardDevice): string {
  const steps = card.steps?.[device] ?? [];
  const list = steps.map((step, at) => `${at + 1}. ${step}`).join('\n');
  return [`**${card.title}**`, card.text, ...(list ? [list] : [])].join('\n\n');
}

async function* streamWithAiSdk(request: StreamRequest): AsyncIterable<StreamPart> {
  const { streamText } = await import('ai');
  const result = streamText({
    model: request.model,
    messages: request.messages,
    ...(request.system ? { system: request.system } : {}),
    ...(request.tools ? { tools: request.tools } : {}),
    ...(request.maxOutputTokens ? { maxOutputTokens: request.maxOutputTokens } : {}),
    ...(request.providerOptions ? { providerOptions: request.providerOptions } : {}),
    ...(request.abortSignal ? { abortSignal: request.abortSignal } : {}),
    maxRetries: 0,
    onError: () => undefined,
  });
  let limits: ProviderLimit[] = [];
  for await (const part of result.fullStream) {
    if (part.type === 'text-delta') yield { type: 'text', delta: part.text };
    else if (part.type === 'tool-call') yield { type: 'tool-call', call: { toolCallId: part.toolCallId, toolName: part.toolName, input: part.input } };
    else if (part.type === 'finish-step') limits = providerLimits(part.response.headers);
    else if (part.type === 'finish') {
      if (part.finishReason === 'length') yield { type: 'length' };
      yield {
        type: 'usage',
        ...(limits.length && { limits }),
        inputTokens: part.totalUsage.inputTokens ?? 0,
        outputTokens: part.totalUsage.outputTokens ?? 0,
      };
    } else if (part.type === 'error') yield { type: 'error', error: part.error };
  }
}

function codeFor(error: unknown, signal: AbortSignal | undefined): ChatErrorCode {
  if (signal?.aborted) return 'aborted';
  const kind = failureKind(error);
  return kind === 'auth' ? 'key_refused' : kind;
}

function chosenProvider(options: SendOptions): ProviderId | undefined {
  return options.provider === undefined ? undefined : assertProviderId(options.provider);
}

function wordsOnly({ files: _files, changes: _changes, ...words }: ChatMessage): ChatMessage {
  return words;
}

async function groundSafely(
  ground: Ground,
  asked: ChatMessage[],
  signal: AbortSignal | undefined,
  query?: string,
  gate?: GroundGate,
): Promise<GroundingReply> {
  const messages = asked.map(wordsOnly);
  try {
    if (gate?.about !== undefined) return await ground(messages, signal, query, gate);
    return query === undefined ? await ground(messages, signal) : await ground(messages, signal, query);
  } catch {
    return { kind: 'error', code: signal?.aborted ? 'aborted' : 'grounding_unavailable' };
  }
}

function ownKeyStep(run: StreamRunner, chosen: Chosen, outer: AbortSignal | undefined, spent: Spent): TextStep {
  return meteredStep(
    async function* (prompt, signal): AsyncIterable<StepEvent> {
      const call = stepCallSettings(chosen.modelId, prompt.kind);
      const parts = run({
        model: chosen.model,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.prompt }],
        maxOutputTokens: call.maxOutputTokens,
        ...(call.providerOptions ? { providerOptions: call.providerOptions } : {}),
        abortSignal: signal,
      });
      for await (const part of parts) {
        if (part.type === 'error') throw part.error;
        if (part.type !== 'tool-call') yield part;
      }
    },
    outer,
    spent,
  );
}

function gateOf(reading: QuestionReading | null): GroundGate | undefined {
  if (!reading?.about) return undefined;
  return reading.sorry === undefined ? { about: reading.about } : { about: reading.about, sorry: reading.sorry };
}

function joinSystem(...parts: readonly (string | undefined)[]): string | undefined {
  const filled = parts.filter((part) => part !== undefined && part !== '');
  return filled.length === 0 ? undefined : filled.join('\n\n');
}

function resolveActions(actions: OwnKeyActions | undefined) {
  if (!actions || actions.rows.length === 0) return null;
  const settings = resolveActionSettings(actions.settings);
  return { rows: actions.rows, settings, prompt: renderActionsPrompt(actions.rows, settings), names: new Set(actions.rows.map((row) => row.name)) };
}

async function toolsFor(actions: ReturnType<typeof resolveActions>): Promise<ToolSet | undefined> {
  if (!actions) return undefined;
  const { actionToolSet } = await import('../../actions/tool-set');
  return actionToolSet(actions.rows, actions.settings);
}

async function cardMakerFor(settings: MakeCardsSettings | null): Promise<CardMaker | null> {
  if (!settings) return null;
  const { createCardMaker } = await import('../../card-data/card-maker');
  return createCardMaker(settings);
}

const NO_ACTIONS: ReadonlySet<string> = new Set();

type ModelSource = {
  fromVault(...args: Parameters<BrowserModelFactory['fromVault']>): Promise<(Omit<BrowserModel, 'provider'> & { provider: string }) | null>;
};

export function createOwnKeyTransport(models: ModelSource, settings: OwnKeyTransportSettings = {}): ChatTransport {
  const run = settings.run ?? streamWithAiSdk;
  const device = settings.device ?? deviceByPointer;
  const earlierFiles = settings.earlierFiles ?? EARLIER_FILES;
  const registered = resolveActions(settings.actions);
  const makeCards = settings.makeCards ? makeCardsSettings(settings.makeCards, registered?.names) : null;
  const systemNow = (): string | undefined => (typeof settings.system === 'function' ? settings.system() : settings.system);

  async function* cardsWithoutKey(ground: Ground, messages: ChatMessage[], options: SendOptions): AsyncIterable<ChatEvent> {
    const reply = await groundSafely(ground, messages, options.signal);
    if (reply.kind === 'error' && reply.code === 'aborted') {
      yield { type: 'error', code: 'aborted' };
      return;
    }
    if (reply.kind === 'notice') {
      yield* reply.events.filter((event) => event.type === 'notice' || event.type === 'sources');
      return;
    }
    const best = reply.kind === 'answer' ? reply.cards?.[0] : undefined;
    const drawn = reply.kind === 'answer' ? reply.answerCards : undefined;
    if (reply.kind !== 'answer' || (!best && !drawn)) {
      yield { type: 'error', code: 'no_key' };
      return;
    }
    yield { type: 'sources', sources: reply.sources };
    if (drawn) yield { type: 'cards', cards: drawn };
    else if (best) yield { type: 'text', delta: cardMarkdown(best, device()) };
    yield { type: 'error', code: 'cards_only' };
  }

  async function* answer(messages: ChatMessage[], options: SendOptions): AsyncIterable<ChatEvent> {
    try {
      const item = readSelection(options.selection);
      if (options.selection !== undefined && !item) throw new Error('Invalid chat selection');
      const wanted = mediaWanted(messages, earlierFiles);
      const chosen = await models.fromVault(chosenProvider(options), options.model, wanted);
      if (!chosen) {
        if (settings.withoutKey === 'cards' && settings.ground) yield* cardsWithoutKey(settings.ground, messages, options);
        else yield { type: 'error', code: 'no_key' };
        return;
      }
      const reader = { provider: chosen.provider, modelId: chosen.modelId, ...(settings.modelReads ? { modelReads: settings.modelReads } : {}) };
      if (filesUnreadable(messages, reader)) {
        yield { type: 'error', code: 'cannot_read_files' };
        return;
      }
      const reads = settings.ground ? settings.readQuestion : undefined;
      const spent: Spent = { inputTokens: 0, outputTokens: 0 };
      const step = reads ? ownKeyStep(run, chosen, options.signal, spent) : null;
      const reading: QuestionReading | null = reads && step ? await readQuestionWith(step, reads, messages) : null;
      const reply = settings.ground ? await groundSafely(settings.ground, messages, options.signal, reading?.query, gateOf(reading)) : null;
      if (reply?.kind === 'error') {
        yield { type: 'error', code: reply.code };
        return;
      }
      if (reply?.kind === 'notice') {
        const shown = reads && step ? await noticeInLanguage(step, reads, reply.events, reading) : reply.events;
        yield* shown.filter((event) => event.type === 'notice' || event.type === 'sources');
        return;
      }
      if (reply) yield { type: 'sources', sources: reply.sources };
      if (reply?.answerCards) yield { type: 'cards', cards: reply.answerCards };
      yield { type: 'model', provider: chosen.provider, model: chosen.modelId };
      const planning = reply?.actionNames;
      const rows = selectedRows(registered?.rows ?? [], item).filter(row => !reads?.recognizeActions || planning?.includes(row.name));
      const actions = rows.length ? resolveActions({ rows, settings: registered?.settings }) : null;
      const system = joinSystem(planning ? undefined : options.system ?? systemNow(), reply?.system, actions?.prompt, selectionPrompt(item, rows), !planning && makeCards ? makeCardsPrompt(makeCards) : undefined);
      const maker = planning ? null : await cardMakerFor(makeCards);
      const tools = actions || maker ? { ...(await toolsFor(actions)), ...maker?.tools } : undefined;
      const cap = reply ? reply.maxOutputTokens : settings.maxOutputTokens;
      const callOptions = Object.hasOwn(MODEL_CALL_OPTIONS, chosen.modelId) ? MODEL_CALL_OPTIONS[chosen.modelId] : undefined;
      const calls: ToolCall[] = [];
      const cardCalls: ToolCall[] = [];
      const picked: readonly AnswerCard[] = reply?.answerCards ?? [];
      const cardsMade = (): ChatEvent[] => {
        const made = maker?.make(cardCalls.splice(0), pagesOf(reply?.sources ?? [], picked)) ?? [];
        return made.length > 0 ? [{ type: 'cards', cards: joinCards(made, picked) }] : [];
      };
      const parts = run({
        model: chosen.model,
        messages: await ownKeyMessages(planning ? messages.slice(-1) : messages, {
          ...reader,
          earlierFiles,
          actionNames: actions?.names ?? NO_ACTIONS,
          ...(chosen.placeFile ? { placeFile: chosen.placeFile } : {}),
          ...(options.signal ? { signal: options.signal } : {}),
        }),
        ...(system ? { system } : {}),
        ...(tools ? { tools } : {}),
        ...(cap ? { maxOutputTokens: cap } : {}),
        ...(callOptions ? { providerOptions: callOptions } : {}),
        ...(options.signal ? { abortSignal: options.signal } : {}),
      });
      for await (const part of parts) {
        if (part.type === 'error') {
          const resetsAt = errorReset(part.error);
          yield { type: 'error', code: codeFor(part.error, options.signal), ...(resetsAt && { resetsAt }) };
          return;
        }
        if (part.type === 'length') continue;
        if (part.type === 'tool-call') {
          (maker?.isMine(part.call) ? cardCalls : calls).push(part.call);
          continue;
        }
        if (part.type === 'usage') {
          yield* cardsMade();
          yield { ...part, inputTokens: part.inputTokens + spent.inputTokens, outputTokens: part.outputTokens + spent.outputTokens };
        } else yield part;
      }
      yield* cardsMade();
      const proposed = actions ? eventForCalls(actions.rows, actions.settings, calls) : null;
      if (proposed?.type === 'proposal' && item) {
        const proposal = bindSelection(proposed.proposal, item);
        yield proposal ? { type: 'proposal', proposal } : { type: 'refused', refusals: ['Action unavailable for this selection.'] };
      } else if (proposed) yield proposed;
    } catch (error) {
      yield { type: 'error', code: codeFor(error, options.signal) };
    }
  }

  async function* send(messages: ChatMessage[], options: SendOptions = {}): AsyncIterable<ChatEvent> {
    yield* answer(messages, options);
    yield { type: 'done' };
  }

  return { reads: { blobs: true, changes: registered !== null }, send };
}
