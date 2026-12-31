# Set up AI providers and automatic fallback

[Open the provider playground](https://assistant.jugaaadi.com/providers.html) · [Use your keys on a website](#shared-server)

1. In **Free & trials**, choose a provider, open **Get key** and create a restricted key.
2. Paste it, select **Retrieve details**, choose a model and check its price and limits.
3. Allow requests and select **Save**. Repeat for a second provider and drag your first choice to the top.

The playground starts with the free-tier filter on. Trials and development accounts are skipped in chat, benchmarks and exported routes. Turning the filter off makes previously enabled trials eligible again. It never adds Paid API entries to a free pool. A provider may still bill your account. Confirm the model is free and set a hard spending limit where available.

If a provider reports a limit before answering, the router tries the next eligible provider. It honours reported retry times and otherwise backs off. If none are ready, the request stops. A partial reply is never replayed. **Test key** and individual benchmark cases stay on the selected provider.

This add-on is opt-in. Start with one key and a non-sensitive prompt. Add a second provider only when the host permits sending the same prompt, history, retrieved documents and action descriptions to either service. Enabling fallback can change who processes that data. Prices, model IDs and availability can change. A free allowance does not guarantee a free deployment.

## Key directory and initial order

Each row links to the provider and its current limits. These are starting points for an account owner. No key is created automatically. The runtime list lives in [catalogue.ts](../packages/assistant/src/routing/catalogue.ts).

| Priority | Provider | Key or console | Server variable | Access and limits |
|---|---|---|---|---|
| 1 | Google Gemini | [Open](https://aistudio.google.com/apikey) | `GOOGLE_GENERATIVE_AI_API_KEY` | [free](https://ai.google.dev/gemini-api/docs/pricing) · Check project quotas, geographic restrictions and data terms. |
| 2 | Groq | [Open](https://console.groq.com/keys) | `GROQ_API_KEY` | [free](https://console.groq.com/docs/rate-limits) · Free plan limits vary by model and organisation. |
| 3 | OpenRouter | [Open](https://openrouter.ai/settings/keys) | `OPENROUTER_API_KEY` | [free](https://openrouter.ai/docs/api-reference/limits) · Use the free router or a :free model. Requests can go to other inference providers. |
| 4 | Z.ai | [Open](https://z.ai/manage-apikey/apikey-list) | `ZAI_API_KEY` | [free](https://docs.z.ai/guides/overview/pricing) · Select a Flash model listed at zero cost. FlashX is separate. |
| 5 | Cloudflare Workers AI | [Open](https://dash.cloudflare.com/profile/api-tokens) | `CLOUDFLARE_API_TOKEN` | [free](https://developers.cloudflare.com/workers-ai/platform/pricing/) · 10,000 neurons per day shared across the account. Use Workers Free to stop at the allowance. |
| 6 | SiliconFlow | [Open](https://cloud.siliconflow.com/account/ak) | `SILICONFLOW_API_KEY` | [free](https://docs.siliconflow.com/en/userguide/rate-limits/rate-limit-and-upgradation) · Select a zero-price chat model in the international console. Account limits apply. |
| 7 | NVIDIA NIM | [Open](https://build.nvidia.com/explore/discover?modal=api-key) | `NVIDIA_API_KEY` | [development](https://build.nvidia.com/explore/discover) · Free endpoints for development. Check model licence. |
| 8 | Cohere | [Open](https://dashboard.cohere.com/api-keys) | `COHERE_API_KEY` | [development](https://docs.cohere.com/v2/docs/rate-limits) · Trial key for evaluation, up to 1,000 calls per month with model limits. |
| 9 | Cerebras | [Open](https://cloud.cerebras.ai/) | `CEREBRAS_API_KEY` | [trial](https://inference-docs.cerebras.ai/support/rate-limits) · Trial credits require a verified payment method and expire after 30 days. |
| 10 | Alibaba Model Studio | [Open](https://modelstudio.console.alibabacloud.com/?tab=globalset#/apikey) | `DASHSCOPE_API_KEY` | [trial](https://www.alibabacloud.com/help/en/model-studio/new-free-quota) · Eligible new users only. Singapore endpoint. Enable free quota only and verify model expiry. |

- **Google first.** Review the [Gemini terms](https://ai.google.dev/gemini-api/terms). Unpaid prompts may be reviewed or used to improve products. Paid access is required to serve users in the EEA, Switzerland or UK. Respect age and region restrictions.
- Choose a free text model in the provider console. The settings require a model ID where there is no fixed suggestion. OpenRouter accepts `openrouter/free` or a `:free` suffix. Z.ai accepts the listed free Flash variants. For other vendors the user verifies the account and exact model. A paid account can bill automatically. For strict zero spend, enable hard provider caps and omit routes that cannot enforce them.
- On Cloudflare, create a scoped Workers AI token and enter the account ID. On Cerebras, go to API Keys. Use Singapore credentials for Alibaba and switch on Free Quota Only. Leave trial and development entries off for production. Review model licenses, CORS and provider-specific support for streaming and tools.
- Providers sharing a project or upstream service can share limits. Use independent approved providers. Never rotate keys to get around a project's cap.

## Device setup

Run the demo with `pnpm -C packages/assistant build` and `pnpm -C apps/demo dev` using an available TEST_PORT. Visit `/providers.html` on that loopback origin. Choose the settings icon, open **Get key**, sign in at the provider, create a restricted credential and paste it back into the password field. Choose **Retrieve details** to query the selected provider with the new or saved key. This is an explicit browser request with no chat prompt. The picker shows candidate models, including reported token limits when available. OpenRouter also supports key spend and budget lookup. The published price example for Gemini 3.5 Flash-Lite is a reference, not a billing tier check. Verify current rates and remaining project quota in the provider console. Some providers return a public catalogue, omit account details, or block browser requests. You can enter a model ID manually. Changing the model or key clears the permission checkbox. Confirm the allowance, enable the entry and save. Drag the grip or use Up and Down. Connect only accounts you control.

The pencil opens a plaintext preview after confirmation. The editor supports line numbers, find and replace, highlighted matches, undo and formatting. Ctrl+F opens search. Alt+Shift+F formats assignments. While the preview is open the download uses the edited draft. Closing it discards edits. Neither editing nor downloading changes the vault.

The single download button exports all saved keys in the supplied pools after confirmation, including disabled keys. The demo supplies both pools through `exportPools`. An unsaved key must be saved first. Only enabled routes enter `ASSISTANT_ROUTES` (free and trials) and `ASSISTANT_PAID_ROUTES` (paid). With one pool, the export uses `ASSISTANT_ROUTES` for compatibility. Keep this plaintext file private and outside version control. Only load it on a trusted server. Other tools can read every variable regardless of which routes are enabled.

For a Groq 403, compare [organization model limits](https://console.groq.com/settings/limits) and [project limits](https://console.groq.com/settings/project/limits) for the project that issued the key. [Model permissions](https://console.groq.com/docs/model-permissions) apply across keys. Retrieve details and try an allowed chat model using Test key. Only the known permission codes are displayed, never arbitrary error bodies.

```tsx
import '@jugaaadi/assistant/styles.css';
import { createDevicePool } from '@jugaaadi/assistant/routing/device';
import { ProviderSettings } from '@jugaaadi/assistant/routing/settings';

const pool = await createDevicePool({ namespace: 'private-demo', defaultFreeOnly: true });
const transport = pool.transport();
const settings = <ProviderSettings pool={pool} />;
```

Create one pool per account in the browser, outside React rendering. Supply its transport to chat and mount the settings only where intended. For knowledge or actions, pass the existing own-key transport settings to `pool.transport(options)`. Browser API requests go directly to providers and depend on their CORS policy. Use server mode for site-owned credentials. Browser keys use the Assistant IndexedDB vault with a non-exportable AES-GCM key. The browser origin can still access it. Isolate trusted local setup from untrusted scripts. See the [OWASP browser storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html). Preferences and cooldowns in local storage contain no credentials. Changing host, port or browser profile changes the storage origin.

## Paid accounts and host benchmarks

Use `createDevicePool({ tier: 'paid' })` for a separate list with its own vault, rates, results and priority. It accepts OpenAI GPT, DeepSeek, Claude, paid Gemini and paid OpenRouter. Verify the exact model ID and its availability to your key before enabling it. Use `createServerPool({ allowPaid: true })` on the server with the environment exported from that list. Server pools reject mixed billing tiers. Free requests never escalate to a paid pool.

Pass a host-owned `Suite` to `<ProviderSettings pool={pool} suite={suite} />`. For local demo use, copy the host JSON to `apps/demo/.tmp/benchmark.json` and reload `/providers.html`. This ignored demo file must contain only non-sensitive test fixtures. A suite defines a title, instructions, and cases with prompt, optional context, expected JSON object, integer level from 1 to 5 and optional critical flag. An optional project supplies a name and a positive budgetUsd. Mark each project case with its stage. Leave stage out for diagnostics.

- Each selected provider receives the same independent instructions, context and prompt once per case. Expected objects stay local. Calls run one at a time for up to 30 seconds each by default with up to 1,024 output tokens, no fallback and no execution. Stop cancels the current request. Provider errors interrupt that model. Completed records are stored on this device by tier, suite, provider, account and model. A practice level does not overwrite them.
- Quality is 90 times the share of difficulty weight passed plus 10 times the share returning JSON objects. The check compares keys, values, types and array order exactly. A failed critical check, zero passes or incomplete run prevents ranking. Lower median elapsed time wins ties. This compares action planning in the fixtures, without testing retrieval, rendering or real user edits.
- Enter current USD prices per million input and output tokens and optional cache rates for each model. Enter zero only when verified. Cached reads and writes replace the matching portion of input tokens. Unknown rates or missing totals leave the estimate unknown. Saved counts are repriced on edits. Check the provider invoice separately for taxes, time-varying rates, fixed fees, tools and other charges.
- A completed project needs every staged case to pass. Its price sums those tasks only. Diagnostics still use tokens and count toward the full benchmark expense. In cost mode eligible models earn 85% of quality plus 15 divided by (1 + project price / budgetUsd). Half of the 15 points are available at the configured reference price. It is a scoring parameter, never a spend cap.
- Review scores and apply the ranked order explicitly. Other enabled providers remain fallbacks after ranked ones. Disable any you do not trust. Drag to override priority. Re-run after changing a model, account or conditions.

## Shared server

Saving in the playground configures that browser and site only. To share your free-tier routes with your own website:

1. Check the priority list. Leave the free-tier filter on. Use the pencil to review the export privately.
2. Keep `ASSISTANT_ROUTES` and just the keys named by your enabled providers. Remove unused keys and paid settings from the draft. The original export includes disabled keys from both tabs.
3. Download `assistant.env` and load those values into your backend’s secret settings. The file is plain text. Never commit it or expose it in frontend code. Delete the local copy once imported.
4. Connect the pool below to your chat handler and restart the backend. Use a test prompt without private data. Changing the browser list later requires updating your server settings too.

```ts
import { createServerPool, sqliteHealth } from '@jugaaadi/assistant/routing/server';
import { createChatHandler } from '@jugaaadi/assistant/server';

const pool = createServerPool({
  state: sqliteHealth(db, 'website-owner'),
  timeoutMs: 30000,
  parallelPerProvider: 1,
  onFailure: (id, health) => metrics.record(id, health.reason),
});
const handler = createChatHandler({ ...pool.chat, authorize, grounding, actions });
const stop = pool.router.startWorker(next => status.set(next?.id));
```

Supply your synchronous SQLite connection, authentication, metrics, status and existing grounding options. Load the exported environment on the server. Create one pool per credential set at startup and share it across requests. The default server excludes trials and development endpoints unless explicitly opted in with `allowEvaluation`. Configure `routes` and a vault-backed `readKey` for other secret managers. For different permission groups use separate routes and scopes. Only public metadata may be returned to visitors.

- The next-provider worker wakes on state changes, at a cooldown deadline and every 15 seconds for shared state. It checks local timestamps, never spends tokens probing models. Call `stop()` on shutdown. Selection rechecks current eligibility on each request, even with the worker off.
- Each attempt reserves a provider slot. Run independent calls in parallel with `Promise.allSettled`. Once slots are occupied, another request tries the next provider. If none qualify the router returns an unavailable error and a retry time when known. Concurrency reservations are local to the pool. SQLite shares cooldowns across restarts and processes on the same database. Multi-host coordination needs a shared store and distributed leases.
- The router tries a provider once per call. HTTP 429, server failures and timeouts move to the next eligible row. Retry-After and supported rate reset headers take precedence over bounded backoff. An estimated retry time is not a guaranteed account reset. A 402 without a reset waits for manual review. Fix credentials, permissions or model IDs after 401, 403 or 404. Call `pool.router.reset(id)` after remediation. Cancellation and invalid requests stop. A stream that already started cannot safely replay. Use only retry-safe model work inside `router.run`, and keep host side effects outside it.
- Disable SDK retries above the router. Use `onRoute` for actual provider and model attribution. The composite model is named `assistant-router/auto`. Set an appropriate allowlist for each workload. A free text model may not support tools or images. Never send an action to the host without validation and confirmation.

## Embedding setup

1. Choose a multilingual embedder such as Harrier and a persistent SQLite file for a single server. The HTTP service should expose `GET /info` and `POST /v1/embeddings`. Put `EMBEDDINGS_BASE_URL` and `EMBEDDINGS_API_KEY` on the server. Chat credentials and embedding credentials are independent.
2. Use `createHttpEmbedder` with the deployed model ID, the model-specific query prefix (`HARRIER_QUERY_PROMPT` for Harrier) and the service variable names. Pin revision, dimensions, prefixes and normalisation. Re-embed on any change to that identity. The gateway computes vectors. The application must sync the content into its vector store.
3. Combine help entries and `actionDocuments(catalogue.rows)` for `startKnowledgeSync`. Use `sqliteVectors(db, entries, hash)` with a stable content hash. Keep the vector database on a persistent volume. On deploy inspect sync status and counts before enabling retrieval. Filter documents by access scope.
4. Follow [action setup](integration.md#finding-actions-by-meaning) for selection, retrieval and confirmation. The chat model reads the question, the embedder retrieves relevant tools and knowledge, and the chat model proposes an answer or action. The application validates, applies and reads the result back.

## TODO

- [x] Isolate paid accounts and add opt-in five-level action benchmarks with task costs, project totals and cost-adjusted ranking.

- [x] Provider links, editable models, user consent, encrypted local keys, removal, priority and environment export.
- [x] Shared health records, deadline worker, bounded retry, parallel slots, pre-output fallback and cancellation.
- [x] Separate browser and server entry points, optional SQLite storage and demo.
- [ ] Verify each operator-supplied key with a minimal opt-in prompt and record tool support, response headers and browser access. Recheck pricing before production.
- [ ] Add scoped provider usage APIs where offered and distinguish reported balances from estimates. Include trend and cost reporting without prompt content.
- [ ] Support provider-issued authorization flows where explicitly available. Keep manual key creation for other vendors.
- [ ] Add distributed reservations for multiple web servers, per-tenant budgets, region rules and a provider capability matrix.
- [ ] Exercise every allowed provider with multilingual tools, retrieval, midstream disconnects and billing caps before routing real traffic.
