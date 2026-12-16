import { useMemo, useState } from 'react';
import type { CallGate } from '../../../packages/assistant/src/server/call-gate';
import { createCompareHandler } from '../../../packages/assistant/src/server/compare/create-compare-handler';
import { createFakeProvider } from '../../../packages/assistant/src/server/testing/fake-provider';
import { createCompareTransport } from '../../../packages/assistant/src/compare/compare-transport';
import { CompareView, type UsedAnswer } from '../../../packages/assistant/src/compare/CompareView';

const DEMO_URL = 'http://demo.invalid/compare';
const REFUSED_MODEL = 'capped-model';

const MODELS = [
  { id: 'swift', keyName: 'GOOGLE_GENERATIVE_AI_API_KEY', delayMs: 25, rank: 1, text: 'Three doors of about 66 cm each suit a 2 m wardrobe.' },
  { id: 'steady', keyName: 'OPENAI_API_KEY', delayMs: 60, rank: 2, text: 'Use three doors so each swings clear of the bed, roughly 66 cm wide.' },
  { id: 'deep', keyName: 'ANTHROPIC_API_KEY', delayMs: 110, rank: 3, text: 'A 2 m wardrobe takes three doors near 66 cm; hinge the outer two away from the bed.' },
  { id: 'capped', keyName: 'DEEPSEEK_API_KEY', delayMs: 40, rank: 1, text: 'This model is over its limit.' },
] as const;

const RANKS = new Map<string, number>(MODELS.map((model) => [`${model.id}-model`, model.rank]));

const DEMO_GATE: CallGate = {
  beforeCall: async (context) =>
    context.model === REFUSED_MODEL ? { allowed: false, code: 'daily_limit' } : { allowed: true, remaining: 'unlimited' },
  afterCall: async (context, usage) => ({ credits: Math.max(1, Math.ceil((usage.inputTokens + usage.outputTokens) / 20)) * (RANKS.get(context.model) ?? 1) }),
};

function demoTransport() {
  const providers = MODELS.map((model) =>
    createFakeProvider({
      id: model.id,
      keyName: model.keyName,
      modelId: `${model.id}-model`,
      script: { kind: 'text', chunks: model.text.split(/(?<= )/), delayMs: model.delayMs, inputTokens: 30, outputTokens: 20 },
    }),
  );
  const handler = createCompareHandler({
    models: MODELS.map((model) => ({ provider: model.id })),
    providers,
    chatAccess: 'everyone',
    gate: DEMO_GATE,
    costRank: (modelId) => RANKS.get(modelId) ?? 0,
    readKey: () => 'demo-key',
    log: () => undefined,
  });
  return createCompareTransport({ url: DEMO_URL, fetch: async (input, init) => handler(new Request(String(input), init)) });
}

export function CompareSection() {
  const transport = useMemo(demoTransport, []);
  const [used, setUsed] = useState<UsedAnswer | null>(null);
  return (
    <main className="demo-page" style={{ maxWidth: '60rem' }}>
      <CompareView transport={transport} onUseAnswer={setUsed} />
      <output data-testid="compare-used" data-model={used?.model ?? ''}>
        {used?.text ?? ''}
      </output>
    </main>
  );
}
