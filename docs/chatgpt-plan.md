# Use a ChatGPT plan on this computer

Available from 0.8.0. The optional Node entry `@jugaaadi/assistant/chatgpt-plan` lets a single-user local app ask for permission to use a ChatGPT plan. The person signs in through OpenAI in their browser. No platform API key, existing Codex credentials or browser token store is involved.

[OpenAI's plan preview](https://developers.openai.com/siwc/token-sharing-open-source) covers eligible open-source and locally hosted apps. Check eligibility before distribution. Keep this entry out of hosted services and browser bundles. The host supplies the controls and opens the system browser. There is no change to the default chat panel.

## Connect

Use one instance in your local Node process. Bind the app to loopback only. Pass the exact HTTP origin that serves both the page and chat route. Use a stable app name and origin across restarts.

```ts
import { resolveAssistantConfig } from '@jugaaadi/assistant';
import { createChatGPTPlan } from '@jugaaadi/assistant/chatgpt-plan';
import { toNodeHandler } from '@jugaaadi/assistant/server';

const config = resolveAssistantConfig({ features: { chatGPTPlan: true } });
const plan = createChatGPTPlan({
  enabled: config.features.chatGPTPlan,
  appName: 'My local app',
  origin: 'http://127.0.0.1:5300',
});
```

The feature defaults to off. Only create the instance when enabled. In an app that also runs remotely, load this entry only in the local build.

Call the following from a trusted local **Continue with ChatGPT** action. The host provides `openBrowser`, for example a desktop shell's external URL opener. It receives the OpenAI authorization URL. Keep that URL out of logs. The promise resolves after the browser has returned and the account has been verified. Do not hold a browser redirect response open waiting for the same browser to finish signing in.

```ts
async function connect(openBrowser: (url: string) => Promise<void>, clientId?: string) {
  const account = await plan.signIn({ openBrowser, clientId });
  const models = await plan.models(account.clientId);
  return { account, models };
}
```

On first use, leave out `clientId`. A temporary listener uses the first free port from 5300 through 5399 on `127.0.0.1`. It closes after a callback, cancellation or five minutes. Pass an AbortSignal as `signal` to cancel. The authorization request uses S256 PKCE, state and a nonce. Sign-in checks the issued client ID, signature, issuer, audience, expiry, nonce and plan permission before replacing any account.

Call `await plan.accounts()` on restart. Each item contains `clientId`, `subject`, optional `email` and `signedIn`. Use the chosen registration's client ID for reconnection. Omit it to add a separate account or workspace. Never select a registration by email alone. Refresh the model picker on switching. Show each model's `displayName` and pass its `slug` to the handler.

## Route the conversation

Keep the selected registration and model on the host. Create a fresh handler when either changes. Preserve your app's own session check. Bind it to the selected local user. This example takes your authorization callback as an argument.

```ts
import type { PlanChatOptions } from '@jugaaadi/assistant/chatgpt-plan';

function localChat(clientId: string, model: string, authorize: NonNullable<PlanChatOptions['authorize']>) {
  const handler = plan.chat({
    clientId, model, authorize,
    systemPrompt: 'Use the app guides. Keep the introduction brief.',
    makeCards: { max: 3, when: 'Show steps in the card only.' },
  });
  return toNodeHandler(handler);
}
```

Mount the result on a private POST route such as `/local/plan/chat`. In React use `createServerTransport({ url: '/local/plan/chat' })`. The handler checks the request origin and destination. It rejects missing or mismatched origins. Keep authentication and CSRF checks on any host controls for sign-in, switching or sign-out too. Do not enable CORS or forward this route through a public tunnel.

The normal chat options for grounding, history, attachments, cards and action proposals are available. Keep app-side confirmation for edits. Use local search if you want to avoid charges for separate services such as embeddings. Do not attach an API credit debit gate or fall back to a paid transport on errors.

Only the selected account and model are used. The adapter streams Responses with storage disabled and supplies conversation history on each turn. It groups function tools in a namespace and waits for completion before releasing calls. [Preview restrictions](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) apply, including no server-side output-token cap, image generation, audio or video input. Use only input types supported by the chosen model.

## Usage and sign-out

Follow the [sign-in UI guidelines](https://developers.openai.com/siwc/ui-ux-guidelines). Explain on first connection that eligible requests count against the user's ChatGPT plan or credits. Offer a link to [ChatGPT usage settings](https://chatgpt.com/settings/usage). Model availability and limits vary by account and workspace. Chat history from ChatGPT is not imported.

When `plan.usagePaused(clientId)` is true, stop sending requests and show the usage link. After the person checks their allowance, `plan.resume(clientId)` allows another attempt. An expired or revoked grant may require signing in again. A rejected request never selects an API key.

Call `await plan.signOut(clientId)` to revoke the refresh token and clear the local session. If `revoked` is false, tell the person the local session was cleared and remote revocation could not be confirmed. Direct them to disconnect the app in ChatGPT settings.

## Credential storage

The default store writes a per-app and origin account file under `~/.jugaaadi/assistant/chatgpt/`. It keeps the host ID, registrations and OAuth credentials. Files are unencrypted, use owner-only permissions on Unix and inherit the user profile ACL on Windows. Use a private user profile, keep the directory out of backups and shared folders, or pass a `PlanStore` backed by your OS credential vault. The store receives sensitive data. Never send it to the browser.

The default store serializes access and replaces files atomically. A second process fails closed if the file is locked. A host with its own store supplies asynchronous `read()` returning the saved string or undefined and `write(record)` to replace it. Supply `exclusive(work)` for cross-process locking when multiple processes share one store. Use a separate store per app and local user. Sign-out keeps the host and registration for reconnection.
