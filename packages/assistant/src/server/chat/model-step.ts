import { streamText, type SystemModelMessage } from 'ai';
import { meteredStep, type StepEvent, type StepUsage, type TextStep } from '../../question/run-steps';
import { stepCallSettings } from '../../question/step-call';
import type { ReadyLink } from '../providers/chain';
import { withFiles, type ChatFile } from './chat-files';
import { readUsage } from './run-chain';

type Part = {
  type: string;
  text?: unknown;
  error?: unknown;
  finishReason?: unknown;
  totalUsage?: unknown;
};

export type MarkSystem = (system: string) => string | SystemModelMessage;

function stoppedForLength(reason: unknown): boolean {
  const unified = typeof reason === 'object' && reason !== null ? (reason as { unified?: unknown }).unified : reason;
  return unified === 'length';
}

export function createLinkStep(link: ReadyLink, outer: AbortSignal, spent: StepUsage, mark?: MarkSystem): TextStep {
  return meteredStep(
    async function* (prompt, signal): AsyncIterable<StepEvent> {
      const call = stepCallSettings(link.modelId, prompt.kind);
      const result = streamText({
        model: link.row.create(link.modelId, link.key),
        system: mark ? mark(prompt.system) : prompt.system,
        ...(prompt.files?.length ? { messages: withFiles([{ role: 'user', content: prompt.prompt }], prompt.files as ChatFile[]) } : { prompt: prompt.prompt }),
        abortSignal: signal,
        maxRetries: 0,
        maxOutputTokens: Math.max(call.maxOutputTokens, prompt.tokens ?? 0),
        ...(call.providerOptions ? { providerOptions: call.providerOptions } : {}),
        onError: () => undefined,
      });
      for await (const raw of result.fullStream) {
        const part = raw as Part;
        if (part.type === 'error') throw part.error ?? new Error('stream error');
        if (part.type === 'text-delta' && typeof part.text === 'string') yield { type: 'text', delta: part.text };
        else if (part.type === 'finish') {
          if (stoppedForLength(part.finishReason)) yield { type: 'length' };
          yield { type: 'usage', ...readUsage(part.totalUsage) };
        }
      }
    },
    outer,
    spent,
  );
}
