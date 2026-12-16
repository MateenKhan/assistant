# @jugaaadi/assistant

An in-app AI assistant for React 18 apps: a chat panel, a Node server part that talks to AI providers, and add-ons that load only when you import them. Almost everything is a setting, colours included.

## Install & use

```sh
npm install @jugaaadi/assistant
```

React 18 and React DOM 18 are peer dependencies.

### 1. The server part

API keys come only from environment variables: `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY` and `DEEPSEEK_API_KEY`. Set the ones you use. The chain is tried in order, and a provider without a key is left out.

```ts
import { createServer } from 'node:http';
import { createChatHandler, toNodeHandler } from '@jugaaadi/assistant/server';

const chat = createChatHandler({
  chain: [{ provider: 'anthropic' }, { provider: 'google' }],
  systemPrompt: 'You help people use My App.',
  chatAccess: 'everyone',
});

createServer(toNodeHandler(chat)).listen(8787);
```

By default only signed-in users may chat: pass `authorize(request)`, returning `{ userId, planId }` for a signed-in user or `null`. `chatAccess: 'everyone'` lets anyone chat. The handler takes a `Request` and returns a `Response`, so it also works as is wherever a route does the same.

### 2. The chat panel

```tsx
import '@jugaaadi/assistant/styles.css';
import { useMemo } from 'react';
import { AssistantPanel, MessageList, createServerTransport, type MessagesView } from '@jugaaadi/assistant';

function Messages({ messages, streaming }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return <MessageList messages={all.map((message) => ({ id: message.id, kind: message.role, text: message.content }))} streamingId={streaming?.id} />;
}

export function Help() {
  const transport = useMemo(() => createServerTransport({ url: '/api/assistant' }), []);
  return <AssistantPanel transport={transport} renderMessages={Messages} mode="auto" />;
}
```

#### Let people use their own key

```tsx
import { useMemo, useState } from 'react';
import {
  AssistantPanel,
  createBrowserModels,
  createKeyCheck,
  createKeyVault,
  createOwnKeyTransport,
  type AiSettingsInput,
} from '@jugaaadi/assistant';

export function OwnKeyHelp() {
  const [settings, setSettings] = useState<AiSettingsInput>({});
  const parts = useMemo(() => {
    const vault = createKeyVault({ databaseName: 'my-app-keys' });
    const models = createBrowserModels(vault);
    return { vault, transport: createOwnKeyTransport(models), keyCheck: createKeyCheck(vault, models) };
  }, []);
  return (
    <AssistantPanel
      transport={parts.transport}
      renderMessages={Messages}
      aiSettings={{ settings, vault: parts.vault, keyCheck: parts.keyCheck, onChange: setSettings }}
    />
  );
}
```

The key is sealed in the browser's IndexedDB and the browser calls the provider directly. Nothing goes through your server. The default Claude model is `claude-haiku-5-5`.

### 3. The video editor and music composer

```tsx
import '@jugaaadi/assistant/video-editor.css';
import { MusicComposer, OPEN_PLAN, VideoEditor } from '@jugaaadi/assistant/video-editor';

export const Editor = () => <VideoEditor />;
export const EditorWithEverything = () => <VideoEditor host={{ plan: OPEN_PLAN, account: OPEN_PLAN }} />;
export const Composer = () => <MusicComposer />;
```

Give the editor a container with a height. Without React, `mountVideoEditor(element)` and `mountMusicComposer(element)` do the same and return a function that closes them.

The paid features (60 fps export, films over 10 minutes, the music maker and the event list) are included. By default each shows a lock whose tooltip links to Zelva's online editor; `OPEN_PLAN` unlocks them all.

## Theming

`mode` is `light`, `dark` or `auto`. `colours` sets any colour role, for example `colours={{ accent: '#0a7d5a' }}`. Each role is also a CSS variable, such as `--assistant-accent`, that your own stylesheet can set.

## Features

- Message tools: drop files, copy, paste, format code, go to the newest message, and long messages folded with word wrap. Each one is a setting.
- Hands-free voice: a clear mic button with a live sound line, using the browser's own speech support.
- App search: answers from your app's own menu, with links, also when the AI credits run out (`search`).
- Change cards: each change the assistant proposes can be approved, dismissed or undone (`actionHost`).
- AI settings: pay with the app's credits or the user's own key; a key only shows its last four characters.
- Compare: one question to several models side by side, with a leader the user picks.
- A video editor and a music composer with its groove pad.

## Entries

| Import | What it holds |
| --- | --- |
| `@jugaaadi/assistant` | The chat panel and the `AssistantConfig` settings with their defaults |
| `@jugaaadi/assistant/server` | The Node part that talks to AI providers |
| `@jugaaadi/assistant/files` | Not built yet: an empty placeholder for the file browser and code editor add-on |
| `@jugaaadi/assistant/compare` | Several models on one task, side by side |
| `@jugaaadi/assistant/pictures` | Not built yet: an empty placeholder for the image generation add-on |
| `@jugaaadi/assistant/video-editor` | Video editor add-on |
| `@jugaaadi/assistant/styles.css` | The stylesheet, with light and dark colours |
| `@jugaaadi/assistant/video-editor.css` | The video editor stylesheet, scoped to the editor root |

## Keys

API keys are read only from environment variables on your server, or from the user's own browser store. They are never written to a file and never printed.

## Licence

MIT, see `LICENSE`. Third-party licences are in `licenses/`.
