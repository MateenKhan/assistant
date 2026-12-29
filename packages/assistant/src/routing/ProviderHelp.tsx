import type { Provider, ProviderId } from './catalogue';
import { GroqHelp } from './GroqHelp';

const CHECKS: Record<ProviderId, string> = {
  google: 'Select the project that owns this key in AI Studio. Check Gemini API access and the free allowance for this model.',
  'google-paid': 'Check that the key belongs to the billing-enabled Gemini project and that its API restrictions allow this app.',
  groq: 'Select the project that issued this key. A replacement key in the same project inherits the same restrictions.',
  openrouter: 'Choose openrouter/free or an ID ending in :free. Check that your routing preferences allow a provider serving it.',
  'openrouter-paid': 'Select a specific chat model. Check the key spending limit and the available account credits.',
  zai: 'Use a general API key with this form. The GLM Coding Plan uses a different endpoint. Choose glm-4.7-flash or glm-4.5-flash here and verify the price before testing.',
  cloudflare: 'Copy the 32-character Account ID from the same account as your token. Check that the token can run Workers AI on that account.',
  siliconflow: 'Use the international console for this connection. Copy a chat model ID with its full publisher prefix and check its price.',
  nvidia: 'Open the model in the NVIDIA catalog. Confirm hosted API access and copy the exact model ID from the API example.',
  cohere: 'Check the trial key allowance. Select a chat model instead of an embedding or reranking model.',
  cerebras: 'Check that your trial credits are active and the selected chat model is available to this account.',
  alibaba: 'Use a key for the Singapore endpoint. Check the workspace, the model’s quota expiry and the free-only setting.',
  openai: 'Check API billing and model access in the project that owns this key. A ChatGPT subscription does not fund API calls.',
  deepseek: 'Check your API balance and choose a chat model listed for this key. Use its exact API ID.',
  anthropic: 'Check that this workspace has API credit and permission for your model. Use a workspace API key.',
};

function firstStep(problem: string) {
  const status = Number(/^HTTP (\d{3})/.exec(problem)?.[1]);
  if (status === 401) return 'Compare the saved key ending with the active key. Paste the full key again without quotes or a Bearer prefix. Replace it if revoked.';
  if (status === 403) return 'Check permission for this operation and model with the account administrator before generating another key.';
  if (status === 402) return 'Check the account balance and billing status. If you want to stay on a free tier, choose a model with remaining free allowance.';
  if (status === 429) return 'Pause retries. Check the request and token limits. Wait for the reset shown by the provider before testing again.';
  if (status >= 500) return 'Check the provider dashboard for an outage. Wait until service returns before retrying.';
  if (status === 400 || status === 404 || status === 422 || /no text|model ID|compatible models/i.test(problem)) return 'Check the exact model ID. If the list is unavailable, copy a supported text chat ID from the provider console into Model.';
  if (/storage/i.test(problem)) return 'Open this page on HTTPS or localhost and allow site storage. Keep your saved keys when changing browser settings.';
  if (/timed out|took longer/i.test(problem)) return 'Wait a moment and try once on a stable connection. If only one model times out, try a smaller chat model.';
  return 'Check the active account and compare the last four characters of your saved key. Paste a new key only if it is missing or wrong.';
}

export function ProviderHelp({ info, model, problem, operation }: {
  info: Provider;
  model: string;
  problem: string;
  operation: 'list' | 'test' | 'save';
}) {
  const network = /could not reach/i.test(problem);
  return (
    <details key={operation + problem} className="ap-help" open={!!problem}>
      <summary data-testid={info.id + '-help'}>Troubleshoot {info.label} access</summary>
      <ol>
        {network ? <>
          <li>Open the <a href={info.keys} target="_blank" rel="noreferrer">{info.label} console ↗</a> on this connection. If it fails to load, check your network or the provider’s service status.</li>
          <li>Open developer tools → Console, then press <strong>{operation === 'list' ? 'Retrieve details' : 'Test key'}</strong> once. Look for a CORS or preflight error. {operation === 'list' ? 'A blocked model list can be skipped by entering a model ID manually.' : 'The model list can work even if the browser blocks chat. A failed connection does not confirm a bad key.'}</li>
          <li>If chat is blocked by CORS, choose another provider or ask the site owner to run the connection on a trusted server. Never paste a key into a public proxy.</li>
        </> : <li>{firstStep(problem)}</li>}
        <li>{CHECKS[info.id]} {info.id === 'zai' && <a href="https://docs.z.ai/guides/overview/quick-start" target="_blank" rel="noreferrer">API setup ↗</a>}</li>
        {info.id === 'groq' && <GroqHelp model={model} problem={problem} />}
        <li>Check <a href={info.limits} target="_blank" rel="noreferrer">pricing and limits ↗</a> for <bdi>{model || 'the selected model'}</bdi>. {network ? 'If browser access works, select a supported chat model.' : <>Use <strong>Retrieve details</strong> to pick an available chat model.</>}</li>
        <li>After resolving the issue, press <strong>Test key</strong> once. This may use credits. After a verified reply, confirm the allowance and save. If it fails again, share only the error code and model name with support.</li>
      </ol>
    </details>
  );
}
