import type { JSONSchema7, LanguageModel, ModelMessage } from 'ai';
import type { AnswerCard, CardDevice } from '../../card-data/answer-card';
import { cardsTool, joinCards, madeCards, makeCardsPrompt, makeCardsSettings, pagesOf, type CardsTool, type MakeCardsOptions } from '../../card-data/made-cards';
import { deviceByPointer } from '../../card-data/device-by-pointer';
import type { ChatCard } from '../../chat-events';
import type { QuestionReading, ReadQuestionOptions } from '../../question/read-question';
import { meteredStep, noticeInLanguage, readQuestionWith, type StepEvent, type TextStep } from '../../question/run-steps';
import { MODEL_CALL_OPTIONS, stepCallSettings, type CallOptions } from '../../question/step-call';
import type { Ground, GroundGate, GroundingReply } from '../transport/server-grounding';
import type { BrowserModelFactory } from './browser-models';
import type { ChatErrorCode, ChatEvent, ChatMessage, ChatTransport, SendOptions } from './chat-transport';
import { failureKind } from './failure-kind';
import { PROVIDERS_WITHOUT_PICTURES, assertProviderId, type ProviderId } from './providers';

export type StreamPart =
  | { type: 'text'; delta: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number }
  | { type: 'length' }
  | { type: 'tool'; name: string; input: unknown }
  | { type: 'error'; error: unknown };

export type { CallOptions } from '../../question/step-call';
export { MODEL_CALL_OPTIONS } from '../../question/step-call';

export type StreamRequest = {
  model: LanguageModel;
  messages: ChatMessage[];
  system?: string;
  maxOutputTokens?: number;
  providerOptions?: CallOptions;
  abortSignal?: AbortSignal;
  tools?: readonly CardsTool[];
};

export type StreamRunner = (request: StreamRequest) => AsyncIterable<StreamPart>;

export type { CardDevice };

export type OwnKeyTransportSettings = {
  system?: string;
  maxOutputTokens?: number;
  run?: StreamRunner;
  ground?: Ground;
  withoutKey?: 'ask' | 'cards';
  device?: () => CardDevice;
  readQuestion?: ReadQuestionOptions;
  makeCards?: MakeCardsOptions | true;
};

type Spent = { inputTokens: number; outputTokens: number };

type Chosen = { model: LanguageModel; modelId: string };

export function cardMarkdown(card: ChatCard, device: CardDevice): string {
  const steps = card.steps?.[device] ?? [];
  const list = steps.map((step, at) => `${at + 1}. ${step}`).join('\n');
  return [`**${card.title}**`, card.text, ...(list ? [list] : [])].join('\n\n');
}

function withPictures(messages: readonly ChatMessage[]): ModelMessage[] {
  return messages.map((message) => {
    const files = message.role === 'user' ? (message.files ?? []) : [];
    if (files.length === 0 || message.role !== 'user') return { role: message.role, content: message.content };
    const parts = files.map((file) => ({ type: 'file' as const, data: file.data, mediaType: file.mediaType ?? file.type ?? 'image/*' }));
    return { role: 'user', content: message.content.trim() === '' ? parts : [{ type: 'text' as const, text: message.content }, ...parts] };
  });
}

function withoutFiles(messages: readonly ChatMessage[]): ChatMessage[] {
  return messages.map(({ files: _files, ...message }) => message);
}

async function* streamWithAiSdk(request: StreamRequest): AsyncIterable<StreamPart> {
  const { jsonSchema, streamText, tool } = await import('ai');
  const tools = request.tools?.map(({ name, description, schema }) => [name, tool({ description, inputSchema: jsonSchema(structuredClone(schema) as JSONSchema7) })] as const);
  const result = streamText({
    model: request.model,
    messages: withPictures(request.messages),
    ...(request.system ? { system: request.system } : {}),
    ...(request.maxOutputTokens ? { maxOutputTokens: request.maxOutputTokens } : {}),
    ...(request.providerOptions ? { providerOptions: request.providerOptions } : {}),
    ...(request.abortSignal ? { abortSignal: request.abortSignal } : {}),
    ...(tools ? { tools: Object.fromEntries(tools) } : {}),
    maxRetries: 0,
    onError: () => undefined,
  });
  for await (const part of result.fullStream) {
    if (part.type === 'text-delta') yield { type: 'text', delta: part.text };
    else if (part.type === 'tool-call') yield { type: 'tool', name: part.toolName, input: part.input };
    else if (part.type === 'finish') {
      if (part.finishReason === 'length') yield { type: 'length' };
      yield {
        type: 'usage',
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

async function groundSafely(
  ground: Ground,
  messages: ChatMessage[],
  signal: AbortSignal | undefined,
  query?: string,
  gate?: GroundGate,
): Promise<GroundingReply> {
  const asked = withoutFiles(messages);
  try {
    if (gate?.about !== undefined) return await ground(asked, signal, query, gate);
    return query === undefined ? await ground(asked, signal) : await ground(asked, signal, query);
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
        if (part.type !== 'tool') yield part;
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
  const given = parts.filter((part) => part !== undefined && part !== '');
  return given.length > 0 ? given.join('\n\n') : undefined;
}

export function createOwnKeyTransport(models: BrowserModelFactory, settings: OwnKeyTransportSettings = {}): ChatTransport {
  const run = settings.run ?? streamWithAiSdk;
  const device = settings.device ?? deviceByPointer;
  const maker = settings.makeCards ? makeCardsSettings(settings.makeCards) : null;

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
      const chosen = await models.fromVault(chosenProvider(options), options.model);
      if (!chosen) {
        if (settings.withoutKey === 'cards' && settings.ground) yield* cardsWithoutKey(settings.ground, messages, options);
        else yield { type: 'error', code: 'no_key' };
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
      const system = joinSystem(options.system ?? settings.system, maker ? makeCardsPrompt(maker) : undefined, reply?.system);
      const picked: readonly AnswerCard[] = reply?.answerCards ?? [];
      const given: unknown[] = [];
      const cardsMade = (): ChatEvent[] => {
        const made = maker ? madeCards(given.splice(0), pagesOf(reply?.sources ?? [], picked), maker) : [];
        return made.length > 0 ? [{ type: 'cards', cards: joinCards(made, picked) }] : [];
      };
      const cap = reply ? reply.maxOutputTokens : settings.maxOutputTokens;
      const callOptions = Object.hasOwn(MODEL_CALL_OPTIONS, chosen.modelId) ? MODEL_CALL_OPTIONS[chosen.modelId] : undefined;
      const parts = run({
        model: chosen.model,
        messages: PROVIDERS_WITHOUT_PICTURES.has(chosen.provider) ? withoutFiles(messages) : messages,
        ...(system ? { system } : {}),
        ...(cap ? { maxOutputTokens: cap } : {}),
        ...(callOptions ? { providerOptions: callOptions } : {}),
        ...(maker ? { tools: [cardsTool(maker)] } : {}),
        ...(options.signal ? { abortSignal: options.signal } : {}),
      });
      for await (const part of parts) {
        if (part.type === 'error') {
          yield { type: 'error', code: codeFor(part.error, options.signal) };
          return;
        }
        if (part.type === 'length') continue;
        if (part.type === 'tool') {
          if (part.name === maker?.toolName) given.push(part.input);
          continue;
        }
        if (part.type === 'usage') {
          yield* cardsMade();
          yield { ...part, inputTokens: part.inputTokens + spent.inputTokens, outputTokens: part.outputTokens + spent.outputTokens };
        } else yield part;
      }
      yield* cardsMade();
    } catch (error) {
      yield { type: 'error', code: codeFor(error, options.signal) };
    }
  }

  async function* send(messages: ChatMessage[], options: SendOptions = {}): AsyncIterable<ChatEvent> {
    yield* answer(messages, options);
    yield { type: 'done' };
  }

  return { send };
}
