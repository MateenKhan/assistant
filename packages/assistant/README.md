# @jugaaadi/assistant

**Want a chat assistant on your website?** Let people ask questions in their own language and get things done without leaving the page.

**[Open chat in Zelva →](https://zelva.jugaaadi.com/design?chat=1)**

We built Assistant for [zelva.jugaaadi.com](https://zelva.jugaaadi.com). Try “Create a wardrobe” or “एक अलमारी बनाओ” in the 3D designer. Once you have a wardrobe selected, try “Make it blue”. This is the live app, so use a practice design.

**[Try the six-step walkthrough with sample data →](https://zelva.jugaaadi.com/assistant-setup/)**

No key, account or installation needed for the walkthrough. It remembers your progress in this browser. Try a spelling mistake, switch languages or cancel a proposed change.

## How would this work on my website?

1. **Choose a model.** Save a sample choice in the walkthrough. To try real replies, open the [provider playground](https://assistant.jugaaadi.com/providers.html), add your key, choose a model and press **Save**. This saves it in your browser. Real requests may cost money.
2. **Add your public pages.** Start with one question people often ask. Give Assistant the title, answer and link from your help page. You control what it can read.
3. **Help it find answers.** Start with word search. To match questions by meaning, an embedding model turns the text into numbers that your app saves in a database.
4. **Welcome people in any language.** A multilingual model can answer a Hindi question using an English help page. Add translations for buttons and local commands. [How languages work](https://github.com/MateenKhan/assistant/blob/main/docs/languages.md)
5. **Choose what chat can do.** Connect actions your website already has. Decide what needs approval and what should always stay in the user’s hands.
6. **Follow a request.** Try “Make it bleu” in the walkthrough. See how a spelling check can find a local command without calling a chat model. Then ask about shelves to see how search works.

## When does it call AI?

Here is one way to set it up. Your app chooses which steps to use.

| When someone asks | What your app can do |
| --- | --- |
| “Make it blue” | Check the selected item and permissions, then use a local action. |
| “Make it bleu” | Correct a known typo while preserving names and measurements. |
| “Where can I put another shelf?” | Search your public pages by wording or meaning. Show a saved answer or ask a model to explain it. |
| “Suggest a colour” | Ask your chosen chat model for a suggestion. Let the person decide whether to apply it. |

Local commands and word search can run without a model. Searching by meaning uses an embedding service. Writing a new reply can use a separate chat model. You choose which services to pay for.

**[Connect your own website, step by step](https://github.com/MateenKhan/assistant/blob/main/docs/get-started.md)** · [More demos](https://assistant.jugaaadi.com) · [Settings](https://github.com/MateenKhan/assistant/blob/main/docs/options.md) · [Changelog](https://github.com/MateenKhan/assistant/blob/main/CHANGELOG.md)

## Install

```sh
npm install @jugaaadi/assistant react react-dom
```

React and React DOM 18 or 19 are peer dependencies. The server part needs Node 18 or later.

## Use

JSON holds the settings only. A React component and a Node server read it, and you write that code once. [Connect it to your app](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/connect.md) has all of it. That page is written for version 0.5.0.

### 1. The chat

`assistant.json` holds props of `<AssistantPanel>`.

```json
{
  "colours": { "accent": "#0a7d5a" },
  "settings": { "placeholder": "Ask about your order", "allowFiles": false, "voiceOn": false },
  "window": { "settings": { "examples": ["Where is my order?"], "wider": false, "taller": false } }
}
```

You get a chat window with green buttons, your own hint in the question box and one example question to tap. There is no mic and no file button. The size buttons are off because your app has to do the resizing.

### 2. Voice typing

**This needs version 0.4.2 or later.** The mic is on by default, because `voiceOn` starts as `true`. It also sends by itself after 1.5 seconds of silence, because `dictationOnly` starts as `false`. Version 0.4.1 ignores `dictationOnly` and always sends by itself, so keep `"voiceOn": false` there.

To let people check their words before they send them, remove `voiceOn` from `settings` and add this to `assistant.json`.

```json
{
  "aiSettings": {
    "settings": {
      "allowCredits": false,
      "allowOwnKey": false,
      "voice": { "dictationOnly": true, "voiceLanguage": "en-IN" }
    }
  }
}
```

The mic now only types, and nothing is sent until the person presses Send. Listening starts in Indian English, and the person can pick another language in AI settings. A `voiceLanguage` in `settings` would win and lock the language.

### 3. The server

`assistant.server.json` holds options of `createChatHandler`.

```json
{
  "chain": [{ "provider": "anthropic" }],
  "systemPrompt": "You help customers of My Shop.",
  "chatAccess": "signed-in"
}
```

Claude answers people who are signed in. Your code tells the server who is signed in, and until then everyone is refused. Keep the provider key in an environment variable such as `ANTHROPIC_API_KEY`, never in JSON.

`"chatAccess": "everyone"` lets anyone chat at your cost, and there are no limits until you add them. Read [public access](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/connect.md#public-access) first.

## Action approvals

Pass a stable `approvals` object to `AssistantPanel` to add a permission picker in the composer. Each open conversation starts in Ask for approval. Switching conversations, replacing the policy or remounting the panel resets it. To reset permissions on a resource or account change, replace the policy when its scope changes.

```tsx
const approvals: ActionApprovals = {
  rules: [
    { id: 'format', label: 'Format text', level: 'auto' },
    { id: 'publish', label: 'Publish a draft', level: 'full' },
    { id: 'erase', label: 'Erase a document', level: 'always' },
  ],
  resolve(proposal, request) {
    const pending = editor.lookupValidatedRequest(proposal, request);
    if (!pending) return null;
    return {
      id: pending.operation,
      confirm: signal => editor.confirmOnce(pending, signal),
    };
  },
};
```

- Approve for me includes `auto`. Full access includes `auto` and `full`. Custom includes only explicitly checked actions. The picker disables `always` rules. Unknown actions get no automatic approval.
- The host resolves a single, validated proposal to an operation and its normal confirmation function. Resolve against a pending request owned by the active user and target. Never trust a model-supplied operation ID, permission level or argument without validation.
- Keep normal review, results and undo in the host UI. Enforce account rights, target identity, current revision and mandatory confirmations in the operation itself, including server-side checks. Check the abort signal before committing. Automatic approval does not grant access to disabled operations.
- Only fresh, plain composer sends can use the one-use approval. Calls from history, retries, attachments, ambiguous proposals and incomplete streams stay manual. For a custom composer, create an approval session and pass a fresh `session.ticket()` as `approval` to each eligible send. Invalidate outstanding tickets when leaving the current context.

## Provider routing

Use the optional routing add-on for device keys or a shared server pool. See the [provider directory, setup guide and TODO](https://github.com/MateenKhan/assistant/blob/main/docs/provider-routing.md). The local demo is at `/providers.html`.

## Finding actions by meaning

Use `commandActions` from `@jugaaadi/assistant/actions` for a host that already has a command parser and a review screen. Define the catalogue once, then share it between client and server.

```ts
const catalogue = commandActions([{
  name: 'move_document',
  description: 'Move the selected document into a folder.',
  requiresSelection: true,
  template: 'move selection into {folder}',
  fields: {
    folder: { description: 'Destination folder', choices: { personal: 'private', work: 'team' } },
  },
}]);
```

1. Include `actionDocuments(catalogue.rows)` from the server entry point in the same vector sync as your help documents. Reserve IDs beginning with `assistant:action:` for those rows. Keep the help search entries separate. Both searches use the same question vector. The optional `sqliteVectors(db, entries, hash)` adapter accepts a synchronous SQLite connection and a hash function matching your sync.
2. Set `grounding.actionSearch` to `actionSearch(catalogue.rows, sync.vectors(), 3)`, provide the query embedder and enable `recognizeActions: true` in `readQuestion`. Pass `actions: catalogue` to the chat handler. For browser keys, use the same read settings and actions with server grounding. A normal question continues to use the answer and card settings. An explicit request can use the retrieved tools allowed by the selection. Without a usable vector, no retrieved tools are offered.
3. Wrap the host transport with `reviewCommands`. Supply `commands: catalogue.commands`, a synchronous `turn` callback returning the chat ID and a validity check, `snapshot`, `unchanged`, `available`, `selectionRef`, the host's `parse` callback and an `accept` callback for the rebuilt proposal. Include both the registered tool and the host proposal action in the selection permissions.
4. The adapter accepts one change at a time. Choices map to configured values. Numeric fields must match the quantities in the source text in order. Literal fields require a full pattern match and the original text, unless mapped through an explicit alias. Keep authorization, final validation, confirmation, execution and result reporting with the host. Use `parseWithoutAI` for optional local shortcuts or omit it to route all requests through the model.

## Configuring local action inputs

Pass `actionInputs` alongside `parseWithoutAI` on `AssistantPanel` or `createConversationStore`. When a window uses a shared chats store, pass both options to `createChatsStore` when you create it.

```ts
const chats = createChatsStore(transport, {
  parseWithoutAI: parseDocumentCommand,
  actionInputs: [{
    requiresAction: 'move',
    phrases: ['file this in {folder}', 'move this to {folder}'],
    values: { folder: { personal: 'private', work: 'team' } },
    command: 'move selection into {folder}',
  }],
});
```

The first matching phrase supplies the text for the host parser. Phrases match the whole message, ignoring case, repeated whitespace and a final period or exclamation mark. Each slot accepts only the labels listed for it. Use `requiresAction` to restrict a rule to selections that allow a particular action. Omit it for commands that need no selection.

The transcript keeps the original wording. If the parser returns `null`, the normal model path also receives the original wording. Your parser and action handler remain responsible for validation, confirmation and execution.

### Protecting input and allowing spelling corrections

Pass `actionRecognition` next to `actionInputs` in the same settings. The following example uses document names from the host.

```ts
const actionRecognition = {
  protectedWords: ['cancel', 'never', 'archive', 'Project Atlas'],
  protectedPatterns: [/\p{N}+/u, /\bREF-[A-Z0-9]+\b/u],
  getProtectedWords: () => documents.map(document => document.title),
  fuzzy: {
    vocabulary: ['move', 'file', 'folder', 'into', 'this'],
    minLength: 4,
    maxEdits: 1,
    maxCorrections: 2,
  },
} as const;
```

Protection applies to both phrase expansion and spelling. Register literal words or phrases, regular expressions for values and a callback for names that can change between messages. The selected name and reference are included automatically when this option is supplied. If an expansion would change a protected value, the parser gets the original wording. These rules operate locally. The host still validates the target, permission and values of every proposal, including proposals from a model.

Omit `fuzzy` to keep protection alone. With `fuzzy` enabled, the host parser gets the first opportunity to recognise an exact command. A refusal or clarification stands. On a miss, the library uses each rule’s phrases and input labels to look for a unique correction. The optional `vocabulary` covers additional words in the host’s own command grammar. The example shows the defaults for the three limits. Setting `maxEdits` to 2 allows a second edit for words of at least eight characters. A swapped adjacent pair counts as one edit. An unresolved tie falls through to the normal chat path with the original message.

The parser may be called twice on a miss. Return a proposal for review and leave execution to the confirmation handler.

## Composer context

On `AssistantPanel`, pass a controlled selection and optional provider controls. A host can use any object kind, such as a wall, cupboard, audio track or video clip.

```tsx
<AssistantPanel
  transport={transport}
  renderMessages={renderMessages}
  selection={selected ? {
    item: { ref: selected.id, kind: selected.kind, name: selected.name,
            revision: String(selected.version), actions: ['resize'] },
    onClear: () => clearSelection(),
  } : undefined}
  providerControl={{
    provider: 'chatgpt-plan', model, models: [{ id: model, label: model }, ...otherModels],
    onModelChange: setModel, account: { name, photo, onSignOut: signOut },
  }}
  settings={{ showMention: false }}
  window={{ settings: { examples: ['Resize it'], exampleIcon: () => <ResizeIcon /> } }}
/>
```

Register action rows with the same names as the actions allowed on each item. Set `requiresSelection: true` on rows that need a target. Only matching registered rows are offered for the selection. The local parser also receives the selection as its second argument. The panel captures it on send and rechecks the reference, kind, revision and action on approval. A custom renderer must do this check itself with `selectionAllows`. Resolve `change.selection.ref` against the host store and verify permissions, current revision and arguments before making a change. Treat every incoming field as untrusted. Use only public references and names since this information can reach the model and chat history.

Without an override the panel follows the current provider and model. In a chat window, the logo and model share the bottom toolbar. Open the chat menu and choose AI settings for the account, usage, available reset times and sign-out. The settings menu works even without a key vault. Use `providerControl={false}` to hide provider controls. The built-in logos cover ChatGPT, OpenAI, Google, Anthropic and DeepSeek. Supply `logo` for other providers. Usage shows the latest request and any reported limits. Custom integrations can pass `limits` with a label and optional `usedPercent`, `remaining` and `resetsAt` in Unix milliseconds. Missing quota data is left unknown. Browser keys and the local ChatGPT plan read supported headers. Only enable `exposeProviderLimits` on a private server where the user owns the quota. Shared server keys keep it off by default.

## Feedback and retries

Pass these optional settings in the `window` prop of `AssistantPanel`. The host decides whether votes leave the browser.

- `onResponseFeedback` receives the message ID, original request, response, source, vote and optional reason. A positive vote is `true`, a negative vote is `false` and withdrawing the vote sends `null`. Callbacks run in order. Handle withdrawals in the host's storage.
- `feedbackText` supplies the visible answer for a custom card. Include only text the user has agreed to share. Attachments and other turns are excluded from the callback.
- `feedbackReasons` lists choices for a negative vote. Updating the reason does not send another model request.
- `retryOnDownvote` defaults to `false`. Enabling it sends a new model request on a negative vote, even for locally recognised commands. This can use credits. The chat keeps the original reply and later turns. The retry uses the rejected turn and its preceding context. Review any new proposal before applying it.

When rendering custom action cards, pass the message and the panel's actions to `AnswerActions` with `feedbackOnly` to show voting controls without copy and regenerate buttons.

## Common settings

| Key | Default | What happens |
| --- | --- | --- |
| `mode` | `"auto"` | Follows the device. Use `"light"` or `"dark"` to fix it |
| `window` | none | Gives the chat window. Without it you get a plain panel |
| `settings.allowFiles` | `true` | People can add files. The server must allow `files` too |
| `settings.maxFiles` | `0` | Files in one question. `0` means no limit |
| `settings.voiceOn` | `true` | Shows the mic |
| `settings.dictationOnly` | `false` | With `true`, the mic types and never sends. Not in 0.4.1 |
| `settings.dictationMaxMs` | `120000` | Voice typing stops after 2 minutes and keeps the words. Not in 0.4.1 |
| `settings.voiceLanguage` | `""` | Uses the browser language |
| `chain` on the server | required | Models to try, in order |
| `files` on the server | off | `true` takes pictures and PDF files |

## All settings

- **Look** [panel](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#panel), [colours](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#colours), [chat window](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#chat-window), [messages](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#messages), [texts](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#texts)
- **Input** [question box](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#question-box), [voice](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#voice), [AI settings](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#ai-settings), [own keys](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#own-keys), [chats store](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#chats-store)
- **Server** [access and models](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#server), [limits and credits](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#limits-and-credits), [your own pages](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#your-own-pages), [page search](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#page-search), [chat memory](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#chat-memory), [proposed changes](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#proposed-changes)
- **Other** [compare models](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#compare), [video editor](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#video-editor), [feature flags](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#feature-flags), [callbacks](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#code-only)
- **From version 0.5.0** [cards under an answer](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/cards.md), [any language](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/languages.md), [the greeting of an empty chat](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md#chat-window)
- **From version 0.7.0** [pictures and videos](https://github.com/MateenKhan/assistant/blob/main/docs/connect.md#files), [cards made by the AI](https://github.com/MateenKhan/assistant/blob/main/docs/cards.md#cards-the-ai-makes)
- **From version 0.8.0** [ChatGPT plan sign-in for local apps](https://github.com/MateenKhan/assistant/blob/main/docs/chatgpt-plan.md)

## Try Assistant

- [Design previews](https://assistant.jugaaadi.com/#previews) · Explore the proposed workspace using sample data and see the planned screens.
- [Provider playground](https://assistant.jugaaadi.com/providers.html) · Connect your own API keys and try a prompt. Requests may use provider credits.
- [Zelva](https://zelva.jugaaadi.com/design?chat=1) · Open the chat in the designer to see how an app connects its own guides and actions.

## Support and licence

The library is free. You can [support the work](https://platform.jugaaadi.com/support?app=assistant) with any amount, or [report a problem](https://github.com/MateenKhan/assistant/issues).

[MIT licence](https://github.com/MateenKhan/assistant/blob/main/LICENSE) and [third-party licences](https://github.com/MateenKhan/assistant/blob/main/packages/assistant/licenses/THIRD-PARTY.md).

## How do I improve an answer?

Ask one question you already know the answer to. Check the public page that came back.

- **Missing or outdated information?** Update the public page, include the words people actually use and refresh your saved entries.
- **Wrong page?** Assistant can combine exact words with similar meanings. Its default search returns up to three matches and uses 0.35 as the minimum similarity score for meaning. Raise it to filter weak matches or lower it if helpful pages are missed. This score measures similarity, not the chance that an answer is correct.
- **Right page, wrong reply?** Check the instructions and compare the same question with another chat model. For a missed command, check the phrases you registered in that language.

Assistant connects your public pages, action rules and models. The accuracy you see depends on all of them. Change one thing at a time and ask the same question again.
