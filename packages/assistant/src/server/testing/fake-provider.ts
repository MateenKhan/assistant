import type { LanguageModelV4CallOptions, LanguageModelV4StreamPart } from '@ai-sdk/provider';
import { APICallError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import type { ProviderKeyName } from '../env';
import type { ProviderRow } from '../providers/registry';

export type FakeScript =
  | { kind: 'text'; chunks: readonly string[]; delayMs?: number; inputTokens?: number; outputTokens?: number }
  | { kind: 'fail'; status: number; message?: string; body?: string }
  | { kind: 'tools'; calls: readonly FakeToolCall[]; chunks?: readonly string[] };

export type FakeToolCall = { toolName: string; input: unknown; toolCallId?: string };

export type FakeProviderOptions = {
  id: string;
  keyName: ProviderKeyName;
  script: FakeScript;
  modelId?: string;
};

export type FakeProviderRow = ProviderRow & {
  readonly calls: number;
  readonly aborted: boolean;
  readonly sentChunks: number;
  readonly keysSeen: readonly string[];
  readonly callOptions: readonly LanguageModelV4CallOptions[];
};

type FakeState = {
  calls: number;
  aborted: boolean;
  sentChunks: number;
  keysSeen: string[];
  callOptions: LanguageModelV4CallOptions[];
};

function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

type Streamed = Extract<FakeScript, { kind: 'text' }>;

function usagePart(script: Streamed, reason: 'stop' | 'tool-calls' = 'stop'): LanguageModelV4StreamPart {
  return {
    type: 'finish',
    finishReason: { unified: reason, raw: reason },
    usage: {
      inputTokens: { total: script.inputTokens ?? 0, noCache: undefined, cacheRead: undefined, cacheWrite: undefined },
      outputTokens: { total: script.outputTokens ?? 0, text: undefined, reasoning: undefined },
    },
  };
}

function toolParts(script: Extract<FakeScript, { kind: 'tools' }>): LanguageModelV4StreamPart[] {
  return script.calls.map((call, index) => ({
    type: 'tool-call',
    toolCallId: call.toolCallId ?? `call-${index + 1}`,
    toolName: call.toolName,
    input: JSON.stringify(call.input),
  }));
}

function textStream(
  script: Streamed,
  state: FakeState,
  signal: AbortSignal | undefined,
  calls: readonly LanguageModelV4StreamPart[] = [],
): ReadableStream<LanguageModelV4StreamPart> {
  const parts: LanguageModelV4StreamPart[] = [
    { type: 'stream-start', warnings: [] },
    { type: 'text-start', id: 't' },
    ...script.chunks.map((delta): LanguageModelV4StreamPart => ({ type: 'text-delta', id: 't', delta })),
    { type: 'text-end', id: 't' },
    ...calls,
    usagePart(script, calls.length > 0 ? 'tool-calls' : 'stop'),
  ];
  let index = 0;
  return new ReadableStream<LanguageModelV4StreamPart>({
    async pull(controller) {
      const part = parts[index++];
      if (!part) return controller.close();
      if (part.type === 'text-delta' && script.delayMs) {
        try {
          await wait(script.delayMs, signal);
        } catch (reason) {
          state.aborted = true;
          return controller.error(reason);
        }
      }
      if (part.type === 'text-delta') state.sentChunks++;
      controller.enqueue(part);
    },
    cancel() {
      state.aborted = true;
    },
  });
}

function failure(script: Extract<FakeScript, { kind: 'fail' }>): APICallError {
  return new APICallError({
    message: script.message ?? `fake provider failed with ${script.status}`,
    url: 'https://fake.invalid/v1/chat',
    requestBodyValues: {},
    statusCode: script.status,
    responseBody: script.body,
    isRetryable: script.status === 429 || script.status >= 500,
  });
}

export function createFakeProvider(options: FakeProviderOptions): FakeProviderRow {
  const state: FakeState = { calls: 0, aborted: false, sentChunks: 0, keysSeen: [], callOptions: [] };
  const { script } = options;
  const doStream = async (call: LanguageModelV4CallOptions) => {
    state.calls++;
    state.callOptions.push(call);
    if (script.kind === 'fail') throw failure(script);
    if (script.kind === 'tools') {
      return { stream: textStream({ kind: 'text', chunks: script.chunks ?? [] }, state, call.abortSignal, toolParts(script)) };
    }
    return { stream: textStream(script, state, call.abortSignal) };
  };
  return {
    id: options.id,
    keyName: options.keyName,
    models: [{ id: options.modelId ?? `${options.id}-model`, label: options.id, costRank: 1 }],
    create: (modelId, key) => {
      state.keysSeen.push(key);
      return new MockLanguageModelV4({ provider: options.id, modelId, doStream });
    },
    get calls() {
      return state.calls;
    },
    get aborted() {
      return state.aborted;
    },
    get sentChunks() {
      return state.sentChunks;
    },
    get keysSeen() {
      return state.keysSeen;
    },
    get callOptions() {
      return state.callOptions;
    },
  };
}
