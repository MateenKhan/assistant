# Jugaaadi Assistant

> MIT-licensed React 18 and 19 chat components, with optional Node server tools. Install @jugaaadi/assistant. Use the installed TypeScript declarations for exact version support.

## Start here

- [Local chat starter](https://github.com/MateenKhan/assistant/tree/main/examples/react-chat)
- [Next.js approval starter](https://github.com/MateenKhan/assistant/tree/main/examples/next-chat)
- [Agent instructions](https://github.com/MateenKhan/assistant/blob/main/plugins/jugaaadi-assistant/skills/jugaaadi-assistant/SKILL.md)
- [Configuration and integration](https://github.com/MateenKhan/assistant/blob/main/docs/integration.md)

## Panel

Import AssistantPanel and the ChatTransport type from @jugaaadi/assistant. Load @jugaaadi/assistant/styles.css once. The required props are transport and renderMessages(view). A stable transport sends messages and yields text deltas, proposals or errors, ending a successful reply with done. Render view.messages and view.streaming. For a proposal use view.renderChanges(message). Optional props include settings, mode, window, languages, approvals and actionHost. Set panel.branding to true to opt into attribution.

## JSON settings

Pass {"themeMode":"auto","chatAccess":"signed-in","features":{"files":false}} to resolveAssistantConfig. Supply themeMode as mode on the panel. Enforce chatAccess on the server. Functions belong in the host, outside JSON.

## ActionApprovals

Pass stable rules with id, label and level (auto, full or always). resolve(proposal, request) must return null or a validated { id, confirm(signal) } target. Keep sensitive operations on always, even in Full access. Recheck authorization and resource state before applying. Invalidate on scope changes. Use actionHost.apply(change) and actionHost.undo(token) for reversible changes.

## Save chats (0.14.0+)

Use connectChatSync with the panel’s chat store and an authenticated send callback. It defaults to no attachments. Use subscribeChatBatches to supply your own durable queue instead. Disconnect on sign-out and isolate accounts. Enforce ownership and deduplicate message IDs on the server. [Private R2 storage and quotas](https://github.com/MateenKhan/assistant/blob/main/docs/storage.md) are optional.

## Server

Use createChatHandler from @jugaaadi/assistant/server and createServerTransport from @jugaaadi/assistant. Keep site credentials on the server. Never send private content to a public search index.
