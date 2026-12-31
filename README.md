# @jugaaadi/assistant

An AI chat for React 18 and 19 apps, with a Node server part. You choose how it looks and works with JSON settings.

**Originally built for Zelva.** Assistant powers the chat at [zelva.jugaaadi.com](https://zelva.jugaaadi.com), where people can ask questions and edit a design without leaving the 3D editor.

[Live demo](https://assistant.jugaaadi.com) · [All options](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/options.md) · [Connect it to your app](https://github.com/MateenKhan/assistant/blob/45965b2d1b087c1ed1c70068fda20631db4d50f6/docs/connect.md) · [Changelog](https://github.com/MateenKhan/assistant/blob/main/CHANGELOG.md)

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

## What comes next

The [design](design/README.md) shows the coming ready app as a page you can click, with example data. The [plan](design/PLAN.md) says what it will do, step by step.
- **From version 0.8.0** [ChatGPT plan sign-in for local apps](https://github.com/MateenKhan/assistant/blob/main/docs/chatgpt-plan.md)

## Try Assistant

- [Design previews](https://assistant.jugaaadi.com/#previews) · Explore the proposed workspace using sample data and see the planned screens.
- [Provider playground](https://assistant.jugaaadi.com/providers.html) · Connect your own API keys and try a prompt. Requests may use provider credits.
- [Zelva](https://zelva.jugaaadi.com) · Open the chat in the designer to see how an app connects its own guides and actions.

## Support and licence

The library is free. You can [support the work](https://platform.jugaaadi.com/support?app=assistant) with any amount, or [report a problem](https://github.com/MateenKhan/assistant/issues).

[MIT licence](https://github.com/MateenKhan/assistant/blob/main/LICENSE) and [third-party licences](https://github.com/MateenKhan/assistant/blob/main/packages/assistant/licenses/THIRD-PARTY.md).
