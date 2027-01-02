# @jugaaadi/assistant

**Five AI replies for about 50 paise (₹0.50 / US$0.0058)** in our [sample budget](https://github.com/MateenKhan/assistant/blob/main/docs/usage.md#what-could-one-chat-cost).

**0.0013 MB** for the chat button. **0.086 MB total** when a visitor opens chat. All browser features together, including the video editor and assets, came to **1.93 MB** in our [React example](https://github.com/MateenKhan/assistant/tree/main/apps/demo/size). Approximate gzip sizes exclude React.

In [Zelva](https://zelva.jugaaadi.com/design?chat=1), a customer can design a wardrobe, change its size and pick a colour in one chat.

Jugaaadi Assistant is free and open source under MIT. Your AI cost depends on the provider, model and length of the chat. Hosting is separate.

## Set up Jugaaadi Assistant on your website in 6 steps

[![💛 Support Zelva for amazing features](https://img.shields.io/badge/%F0%9F%92%9B%20Support%20Zelva%20for%20amazing%20features-276749?style=for-the-badge)](https://platform.jugaaadi.com/support?app=zelva&page=%2Fassistant%2Fnpm)

1. 🤖 [Choose an AI model](https://assistant.jugaaadi.com/providers.html) and [set a budget](https://github.com/MateenKhan/assistant/blob/main/docs/usage.md#set-a-budget).
2. 💬 [Add chat to your React 18 or 19 website](https://github.com/MateenKhan/assistant#add-chat-to-an-existing-app).
3. 📄 Add public help pages in the languages your customers use.
4. 🔎 Match common requests locally, then search your pages by meaning.
5. 🔐 Connect actions and choose which changes need approval.
6. ✅ Ask a question, make a change and undo it.

**[See the setup guide →](https://assistant.jugaaadi.com/build-your-own-ai-assistant/)** · No sign-up or key needed.

[Set up free AI models](https://assistant.jugaaadi.com/providers.html) · [Recognise guest devices](https://assistant.jugaaadi.com/settings/#device) for one-time credits · [Search all settings](https://assistant.jugaaadi.com/settings/)

[![MIT licence](https://img.shields.io/badge/license-MIT-276749)](https://github.com/MateenKhan/assistant/blob/main/LICENSE) [![TypeScript](https://img.shields.io/badge/TypeScript-types%20included-2563eb)](https://github.com/MateenKhan/assistant/blob/main/packages/assistant/src/index.ts) [![npm](https://img.shields.io/npm/v/@jugaaadi/assistant)](https://www.npmjs.com/package/@jugaaadi/assistant)

**[Try without a key](https://assistant.jugaaadi.com/try/)** · [Open React in StackBlitz](https://stackblitz.com/github/MateenKhan/assistant/tree/main/examples/react-chat?file=Chat.tsx) · [Open Next.js](https://stackblitz.com/github/MateenKhan/assistant/tree/main/examples/next-chat?file=app/page.js) · [Integration guides](https://assistant.jugaaadi.com/guides/) · [Starter files on GitHub](https://github.com/MateenKhan/assistant/tree/main/examples)

[![Illustration of approving and undoing a draft in Jugaaadi Assistant](https://raw.githubusercontent.com/MateenKhan/assistant/main/apps/demo/public/approval.gif)](https://assistant.jugaaadi.com/try/)

## Start a new example

```sh
npx @jugaaadi/assistant@latest init
```

Creates a new `jugaaadi-chat` folder and prints how to run it. Use `--react` for Vite or `--next` for Next.js. Existing files stay untouched.

## Add chat to an existing app

[Load chat only when opened →](https://github.com/MateenKhan/assistant/tree/main/apps/demo/size) Copy the two React files for the small button above. For an always-visible example, use the code below.

```sh
npm install @jugaaadi/assistant
```

Save as `Chat.tsx`, render `<Chat />` and ask **When are you open?** This first reply runs locally.

```tsx
import { AssistantPanel, type ChatTransport } from '@jugaaadi/assistant';
import '@jugaaadi/assistant/styles.css';

const transport: ChatTransport = {
  async *send(messages) {
    const question = messages.at(-1)?.content ?? '';
    const reply = /hours|open/i.test(question) ? 'Open weekdays, 9 to 5.' : 'Ask about opening hours.';
    yield { type: 'text', delta: reply };
    yield { type: 'done' };
  },
};

export default function Chat() {
  return <AssistantPanel transport={transport} settings={{ voiceOn: false }}
    renderMessages={({ messages }) => messages.map(m => <p key={m.id}>{m.role} · {m.content}</p>)} />;
}
```

**Ready for AI?** [Connect Express and Node](https://assistant.jugaaadi.com/guides/express-node-ai-assistant/) or [use Next.js](https://assistant.jugaaadi.com/guides/nextjs-ai-chat-panel/). Keep site credentials on your server.

**Using Claude Code?** Install the [integration skill](https://github.com/MateenKhan/assistant/tree/main/plugins/jugaaadi-assistant).

```text
/plugin install jugaaadi-assistant --marketplace MateenKhan/assistant
```

[Using shadcn? Add the starter component →](https://github.com/MateenKhan/assistant/blob/main/examples/README.md#shadcn)

### Built by Jugaaadi, used by Jugaaadi, free for all Jugaaadis in the world.

### [zelva.**jugaaadi**.com](https://zelva.jugaaadi.com) · [Try live chat ↗](https://zelva.jugaaadi.com/design?chat=1)

Free and open source under the MIT licence. To show a small credit in your own chat, pass `panel={{ branding: true }}` to `AssistantPanel`. It’s off by default.

💬 [Send feedback or suggest a feature](https://platform.jugaaadi.com/feedback?app=assistant&page=npm) · [GitHub issues](https://github.com/MateenKhan/assistant/issues)

**Automatic fallback** · Enable two free-tier providers. If one hits a limit before replying, Assistant tries the next. [Use your keys on your website →](https://github.com/MateenKhan/assistant/blob/main/docs/provider-routing.md#shared-server)

## Top 10 chat features

| In chat | On your website |
| --- | --- |
| 👍 Like or dislike replies | 🔎 Find answers on public pages |
| 📎 Attach files | 🗂️ Open links and actions in cards |
| 🎙️ Speak into the mic | 🎯 Highlight buttons with **Show me** |
| 💬 Switch between chat tabs | ✅ Approve or undo changes |
| 🎞️ Ask about photos and videos¹ | 🔐 Use your sign-in, sign-up and upgrade screens |

**[See all features →](https://assistant.jugaaadi.com/#features)** · **[Preview future features →](https://assistant.jugaaadi.com/#previews)**

¹ Requires a compatible model. Video analysis needs your own key.

[Setup guide](https://github.com/MateenKhan/assistant/blob/main/docs/get-started.md) · [Code examples](https://github.com/MateenKhan/assistant/blob/main/docs/integration.md) · [Demos](https://assistant.jugaaadi.com)

[Give guests free credits and reward signups](https://github.com/MateenKhan/assistant/blob/main/docs/usage.md)

## Save new messages in the background

[Save chats on your server](https://assistant.jugaaadi.com/guides/save-react-chat-history/) with Assistant 0.14.0 or later. Sync is off by default. Tell people who can read their chats before you turn it on.

```ts
import { connectChatSync } from '@jugaaadi/assistant'

const disconnect = connectChatSync(chats, {
  enabled: true,
  batchSize: 8,
  delayMs: 100,
  roles: ['user', 'assistant'],
  includeText: true,
  files: 'none',
  send: (batch, signal) => saveToYourServer(batch, signal),
})
```

Call `disconnect()` when the account changes. Your callback receives a chat ID and messages with stable IDs. Use those IDs to handle retries. Upload file blobs with multipart requests or a private storage adapter. Check the session on the server.

Use `files: 'none'` (default), `'names'` or `'originals'`. Use `filter` to exclude messages. Drafts and old conversations stay local. Failed batches retry in memory while connected.

For offline delivery, use `subscribeChatBatches(chats, { enabled: true, enqueue: saveToLocalQueue })`. It passes changes to your queue immediately with the same file and text filters. Keep each account’s queue separate. Your app handles batching, retries and delivery. Call the returned function on sign-out.

**Storing chat attachments in R2?** [Set file sizes, monthly request limits and guest allowances](https://github.com/MateenKhan/assistant/blob/main/docs/storage.md). Storage stays off until you enable it on your server.

## More free Jugaaadi plugins

[Social Manager](https://www.npmjs.com/package/@jugaaadi/social-manager) · Plan and preview posts. Publishing needs your own server.

[Table](https://www.npmjs.com/package/@jugaaadi/table) · [Folder Tree](https://www.npmjs.com/package/@jugaaadi/folder-tree) · [Advance Scroll Input](https://www.npmjs.com/package/@jugaaadi/advance-scroll-input) · [Joystick](https://www.npmjs.com/package/@jugaaadi/joystick) · [View Cube](https://www.npmjs.com/package/@jugaaadi/view-cube)

AI and hosting may cost extra. [Improve answer accuracy →](https://github.com/MateenKhan/assistant/blob/main/docs/get-started.md#improve-an-answer)

## 💛 [Support Zelva for amazing features](https://platform.jugaaadi.com/support?app=zelva&page=%2Fassistant%2Fnpm)

Assistant started in [Zelva](https://zelva.jugaaadi.com). Your support helps us build new features and keep Assistant free for everyone.
