import type { SharedV4ProviderOptions } from '@ai-sdk/provider';

export type CallOptions = SharedV4ProviderOptions;

export type StepCallSettings = { maxOutputTokens: number; providerOptions?: CallOptions };

export const MODEL_CALL_OPTIONS: Readonly<Record<string, CallOptions>> = {
  'claude-haiku-5-5': { anthropic: { thinking: { type: 'disabled' }, effort: 'low' } },
};

export const QUIET_STEP_TOKENS = 200;
export const THINKING_STEP_TOKENS = 4000;

const NEVER_THINKS: readonly RegExp[] = [/^claude-haiku-4-5/];
const TAKES_EFFORT: readonly RegExp[] = [
  /^claude-(fable|mythos)-/,
  /^claude-(opus|sonnet|haiku)-[5-9]/,
  /^claude-opus-4-[5-8]/,
  /^claude-sonnet-4-6/,
];

function matches(rules: readonly RegExp[], modelId: string): boolean {
  return rules.some((rule) => rule.test(modelId));
}

export function stepCallSettings(modelId: string): StepCallSettings {
  const fixed = Object.hasOwn(MODEL_CALL_OPTIONS, modelId) ? MODEL_CALL_OPTIONS[modelId] : undefined;
  if (fixed) return { maxOutputTokens: QUIET_STEP_TOKENS, providerOptions: fixed };
  if (matches(NEVER_THINKS, modelId)) return { maxOutputTokens: QUIET_STEP_TOKENS };
  if (matches(TAKES_EFFORT, modelId)) return { maxOutputTokens: THINKING_STEP_TOKENS, providerOptions: { anthropic: { effort: 'low' } } };
  return { maxOutputTokens: THINKING_STEP_TOKENS };
}
