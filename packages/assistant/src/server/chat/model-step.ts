import { streamText } from 'ai';
import { withDeadline, type TextStep } from '../../question/run-steps';
import { stepCallSettings } from '../../question/step-call';
import type { CallUsage } from '../call-gate';
import type { ReadyLink } from '../providers/chain';

type Part = { type: string; text?: unknown; error?: unknown; totalUsage?: { inputTokens?: unknown; outputTokens?: unknown } };

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function createLinkStep(link: ReadyLink, outer: AbortSignal, spent: CallUsage): TextStep {
  const call = stepCallSettings(link.modelId);
  return (prompt, timeoutMs) =>
    withDeadline(timeoutMs, outer, async (signal) => {
      const result = streamText({
        model: link.row.create(link.modelId, link.key),
        system: prompt.system,
        prompt: prompt.prompt,
        abortSignal: signal,
        maxRetries: 0,
        maxOutputTokens: call.maxOutputTokens,
        ...(call.providerOptions ? { providerOptions: call.providerOptions } : {}),
        onError: () => undefined,
      });
      let text = '';
      for await (const raw of result.fullStream) {
        const part = raw as Part;
        if (part.type === 'error') throw part.error ?? new Error('stream error');
        if (part.type === 'text-delta' && typeof part.text === 'string') text += part.text;
        else if (part.type === 'finish') {
          spent.inputTokens += count(part.totalUsage?.inputTokens);
          spent.outputTokens += count(part.totalUsage?.outputTokens);
        }
      }
      return text;
    });
}
