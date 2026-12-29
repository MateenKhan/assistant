import { isStepCount, streamText, type ModelMessage, type SystemModelMessage, type ToolSet } from 'ai';
import { errorReset, providerLimits, type ProviderLimit } from '../../provider-usage';
import type { ToolCall } from '../../actions/action-types';
import type { CallUsage } from '../call-gate';
import { classifyProviderError, type ClassifiedError } from '../errors/classify';
import type { ReadyLink } from '../providers/chain';
import type { ChatEvent } from './events';
import { safeLine, type ChatLogger } from './safe-log';

export type ChainRequest = {
  links: readonly ReadyLink[];
  exposeProviderLimits?: boolean;
  system: string | SystemModelMessage;
  messages: ModelMessage[];
  tools?: ToolSet;
  signal: AbortSignal;
  maxRetriesPerProvider: number;
  maxSteps: number;
  maxOutputTokens?: number;
  log: ChatLogger;
};

export type ChainOutcome =
  | { kind: 'ok'; link: ReadyLink; usage: CallUsage; limits?: ProviderLimit[]; toolCalls: ToolCall[] }
  | { kind: 'failed'; error: ClassifiedError; resetsAt?: string }
  | { kind: 'aborted' };

type Attempt = { failure?: unknown; sentText: boolean; usage: CallUsage; limits?: ProviderLimit[]; toolCalls: ToolCall[] };

type StreamPart = {
  type: string;
  text?: unknown;
  error?: unknown;
  totalUsage?: unknown;
  response?: { headers?: Record<string, string> };
  toolCallId?: unknown;
  toolName?: unknown;
  input?: unknown;
};

function toolCallOf(part: StreamPart): ToolCall | null {
  if (typeof part.toolName !== 'string') return null;
  const call: ToolCall = { toolName: part.toolName, input: part.input };
  if (typeof part.toolCallId === 'string') call.toolCallId = part.toolCallId;
  return call;
}

export function readUsage(value: unknown): CallUsage {
  const usage = (value ?? {}) as { inputTokens?: unknown; outputTokens?: unknown; inputTokenDetails?: { cacheReadTokens?: unknown; cacheWriteTokens?: unknown } };
  const read: CallUsage = {
    inputTokens: typeof usage.inputTokens === 'number' ? usage.inputTokens : 0,
    outputTokens: typeof usage.outputTokens === 'number' ? usage.outputTokens : 0,
  };
  const details = usage.inputTokenDetails;
  if (typeof details?.cacheReadTokens === 'number') read.cacheReadTokens = details.cacheReadTokens;
  if (typeof details?.cacheWriteTokens === 'number') read.cacheWriteTokens = details.cacheWriteTokens;
  return read;
}

async function* attemptLink(link: ReadyLink, request: ChainRequest): AsyncGenerator<ChatEvent, Attempt> {
  const attempt: Attempt = { sentText: false, usage: { inputTokens: 0, outputTokens: 0 }, toolCalls: [] };
  try {
    const result = streamText({
      model: link.row.create(link.modelId, link.key),
      system: request.system,
      messages: request.messages,
      tools: request.tools,
      abortSignal: request.signal,
      maxRetries: request.maxRetriesPerProvider,
      stopWhen: isStepCount(request.maxSteps),
      maxOutputTokens: request.maxOutputTokens,
    });
    for await (const raw of result.fullStream) {
      const part = raw as StreamPart;
      if (part.type === 'text-delta' && typeof part.text === 'string' && part.text !== '') {
        attempt.sentText = true;
        yield { type: 'text', delta: part.text };
      } else if (part.type === 'error') {
        attempt.failure = part.error ?? new Error('stream error');
        break;
      } else if (part.type === 'tool-call') {
        const call = toolCallOf(part);
        if (call) attempt.toolCalls.push(call);
      } else if (part.type === 'finish-step' && request.exposeProviderLimits) {
        const limits = providerLimits(part.response?.headers);
        if (limits.length) attempt.limits = limits;
      } else if (part.type === 'finish') {
        attempt.usage = readUsage(part.totalUsage);
      }
    }
  } catch (error) {
    attempt.failure = error;
  }
  return attempt;
}

function describeFailure(link: ReadyLink, classified: ClassifiedError, failure: unknown): string {
  const message = failure instanceof Error ? failure.message : String(failure);
  const status = classified.status === undefined ? '' : ` status=${classified.status}`;
  return `assistant chat: ${link.row.id}/${link.modelId} failed code=${classified.code}${status} message=${message}`;
}

export async function* streamAlongChain(request: ChainRequest): AsyncGenerator<ChatEvent, ChainOutcome> {
  const secrets = request.links.map((link) => link.key);
  for (const [index, link] of request.links.entries()) {
    yield { type: 'model', provider: link.row.id, model: link.modelId };
    const attempt = yield* attemptLink(link, request);
    if (request.signal.aborted) return { kind: 'aborted' };
    if (attempt.failure === undefined) return { kind: 'ok', link, usage: attempt.usage, ...(attempt.limits && { limits: attempt.limits }), toolCalls: attempt.toolCalls };
    const classified = classifyProviderError(attempt.failure);
    request.log(safeLine(describeFailure(link, classified, attempt.failure), secrets));
    const next = request.links[index + 1];
    if (attempt.sentText || !classified.retryable || !next) {
      const resetsAt = request.exposeProviderLimits ? errorReset(attempt.failure) : undefined;
      return { kind: 'failed', error: classified, ...(resetsAt && { resetsAt }) };
    }
    yield { type: 'failover', from: link.row.id, to: next.row.id, reason: classified.code };
  }
  return { kind: 'failed', error: { code: 'provider_down', retryable: false } };
}
