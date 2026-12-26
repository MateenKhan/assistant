# Connect the JSON to your app

JSON holds settings only. It does not draw the chat, sign people in or call a model. Your React app draws the panel and your Node server calls the model, and both read your JSON. You write this code once.

This page is for the release after 0.4.1. For 0.4.1, use the [guide of that version](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#install--use).

You need three JSON files.

| File | Read by | Holds |
| --- | --- | --- |
| `assistant.json` | your React app | Props of `<AssistantPanel>` |
| `assistant.server.json` | your server | Options of `createChatHandler` |
| `assistant.limits.json` | your server | Options of `createLimits` |

The [option reference](options.md) lists every key.

## The browser

An example `assistant.json`, in which the mic only types and the person can change the language.

```json
{
  "settings": { "placeholder": "Ask about your order", "allowFiles": false },
  "window": { "settings": { "examples": ["Where is my order?"], "wider": false, "taller": false } },
  "aiSettings": {
    "settings": {
      "allowCredits": false,
      "allowOwnKey": false,
      "voice": { "dictationOnly": true, "voiceLanguage": "en-IN" }
    }
  }
}
```

The component that reads it.

```tsx
import '@jugaaadi/assistant/styles.css';
import {
  AssistantPanel,
  MessageList,
  createBrowserModels,
  createChatsStore,
  createKeyCheck,
  createKeyVault,
  createServerTransport,
  useKeptAiSettings,
} from '@jugaaadi/assistant';
import type { AiSettingsInput, AssistantPanelProps, MessagesView } from '@jugaaadi/assistant';
import json from './assistant.json';

type AssistantJson = Partial<Omit<AssistantPanelProps, 'aiSettings'>> & { aiSettings?: { settings?: AiSettingsInput } };

const { aiSettings, window: chatWindow, ...panel } = json as AssistantJson;
const transport = createServerTransport({ url: '/api/assistant' });
const chats = createChatsStore(transport);
const vault = createKeyVault({ databaseName: 'my-app-keys' });
const keyCheck = createKeyCheck(vault, createBrowserModels(vault));

const showMessages = ({ messages, streaming, window: inWindow, ask, actions, waiting }: MessagesView) => (
  <MessageList
    messages={(streaming?.content ? [...messages, streaming] : messages).map((message) => ({
      id: message.id,
      kind: message.notice ? 'notice' : message.role,
      text: message.content,
      sources: message.sources,
      notice: message.notice,
      at: message.at,
      helpful: message.helpful,
      stopped: message.stopped,
    }))}
    streamingId={streaming?.id}
    settings={{ look: inWindow ? 'window' : 'classic' }}
    onAsk={ask}
    actions={actions}
    waiting={waiting}
  />
);

export function Chat() {
  const [settings, onChange] = useKeptAiSettings(aiSettings?.settings, 'my-app-ai-settings');
  return (
    <AssistantPanel
      {...panel}
      transport={transport}
      renderMessages={showMessages}
      window={chatWindow && { ...chatWindow, chats }}
      aiSettings={aiSettings && { settings, onChange, vault, keyCheck }}
    />
  );
}
```

- Give the parent element a height, because the chat fills it.
- TypeScript needs `resolveJsonModule`.
- Without `window` in the JSON you get the plain panel. Without `aiSettings` there is no settings button.
- `useKeptAiSettings` keeps the person's choices in this browser. It never keeps a key.
- `vault` and `keyCheck` are required by `aiSettings`, even when own keys are off.
- The `wider` and `taller` buttons are off here. They only call `onSize`, and your app has to change the size.

To keep the person from changing the language, move `voiceLanguage` from `aiSettings.settings.voice` to `settings`. A key in `settings` always wins.

## The server

An example `assistant.server.json`.

```json
{
  "chain": [{ "provider": "anthropic" }],
  "systemPrompt": "You help customers of My Shop.",
  "chatAccess": "signed-in"
}
```

An example `assistant.limits.json`. It gives each person 20 messages a day and all people together 1000 credits a month.

```json
{ "plans": [{ "planId": "free", "messagesPerDay": 20 }], "monthlyCap": 1000 }
```

Without `costs`, each call counts as 1 credit, so this is about 1000 calls a month.

The server that reads both files. `findSession` stands for your own sign-in check, which this library does not have.

```ts
import { createServer } from 'node:http';
import { createChatHandler, createLimits, toNodeHandler, type ChatHandlerOptions } from '@jugaaadi/assistant/server';
import options from './assistant.server.json' with { type: 'json' };
import limits from './assistant.limits.json' with { type: 'json' };
import { findSession } from './my-sessions.js';

const chat = createChatHandler({
  ...(options as ChatHandlerOptions),
  gate: createLimits(limits),
  authorize: async (request) => {
    const session = await findSession(request.headers.get('cookie'));
    return session ? { userId: session.userId, planId: 'free' } : null;
  },
});

createServer(toNodeHandler(chat)).listen(8787);
```

- Set the provider key as an environment variable of the server, such as `ANTHROPIC_API_KEY`. Never put a key in JSON.
- Send `/api/assistant` of your site to this port, so that the browser sends your cookie along.
- `authorize` returns `null` for a person who is not signed in. The chat then asks them to sign in.
- The handler takes a `Request` and returns a `Response`, so it also works without `toNodeHandler` in a framework that uses those.
- The counts are lost on restart and are not shared between servers. Pass your own `store` to `createLimits` to keep them.

## Public access

`"chatAccess": "everyone"` lets anyone on the internet use your key, and you pay for it. Without `gate` there is no limit at all.

- Everyone for whom `authorize` returns `null` shares one daily count. One visitor can use it up for all. To count visitors apart, return a `userId`, a `planId` and an `ipPrefix` for each of them.
- Set `monthlyCap`, and also set a spending limit in the account of your provider. The cap is checked before a call and counted after it, so calls that run at the same time can pass it.
- Keep the counts in your own `store`. With the default, a restart sets them back to zero.

## Files

The chat window shows the attach button by default, but the server refuses files by default. The examples above turn them off in the browser. To allow them, remove `allowFiles`, add `"shrinkPicturesToPx": 1500` to `settings` in `assistant.json` and add `"files": true` to `assistant.server.json`.

From version 0.7.0, `messageMedia` draws the files in the chat. Import it and add one line to `showMessages`:

```tsx
text: message.content,
...messageMedia(message.files),
```

- **Pictures** open over the whole screen with one press, before and after they are sent. A question may be a picture alone.
- **Videos** play with the normal controls of the browser. Which kinds of video play depends on the browser. They are off, and there are two ways to allow them:
  - `"allowVideos": true` in `settings`: a video only shows. It stays on the person's device, no AI gets it, and the question box says so.
  - A video type in `acceptedKinds`, such as `"video/mp4"`: the video goes to the AI. This needs a person's own key for [a model that reads videos](options.md#which-model-reads-what).
- **After a reload** the videos are gone and only their names stay. Pictures stay as small copies when the chats store has `keepPreviews`.
- **There is no video editing in the chat.** The [video editor](options.md#video-editor) is an add-on of its own.

## More parts

- [All options](options.md)
- [Cards under an answer](cards.md)
- [Any language](languages.md)
- [Functions and objects that JSON cannot hold](options.md#code-only)
- [Answer only from your own pages](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#answer-only-from-your-own-help-pages)
- [Let people use their own key](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#let-people-use-their-own-key)
- [Use fewer tokens in long chats](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#chat-memory)
