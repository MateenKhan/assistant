import type { ProviderId } from './catalogue';
import type { ModelChoice } from './model-list';

export function ModelDetails({ id, choice, budget }: { id: ProviderId; choice?: ModelChoice; budget?: string }) {
  const google = id === 'google' || id === 'google-paid';
  const lite = google && choice?.id === 'gemini-3.5-flash-lite';
  return (
    <div className="ap-facts" data-testid="model-details">
      {choice && <strong>{choice.label}</strong>}
      {choice?.input && <div>Input limit · {choice.input.toLocaleString()} tokens</div>}
      {choice?.output && <div>Output limit · {choice.output.toLocaleString()} tokens</div>}
      {choice?.context && <div>Context · {choice.context.toLocaleString()} tokens</div>}
      {choice?.price && <div>Per million tokens · ${choice.price.in} input · ${choice.price.out} output</div>}
      {lite && <div>
        <a href="https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite#pricing" target="_blank" rel="noreferrer">Published rates ↗</a>
        <div>Free tier · $0 within eligible limits</div>
        <div>Standard paid · $0.30 text input · $2.50 output per million tokens</div>
      </div>}
      {choice && !lite && !choice.price && <div>Price unavailable from this lookup. Check the provider’s rates.</div>}
      {google ? <div>Project usage and remaining quota are separate. <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noreferrer">Check Google AI Studio ↗</a></div>
        : <div>{budget || 'Remaining allowance unavailable from this lookup.'}</div>}
    </div>
  );
}
