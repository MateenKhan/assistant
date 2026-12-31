# Run a starter

Use Node 22.12+ and npm. With Assistant 0.12.2 or later, run `npx @jugaaadi/assistant@latest init --react` or `npx @jugaaadi/assistant@latest init --next`. The new `jugaaadi-chat` directory contains only example files.

Prefer a manual setup? Copy either folder outside this workspace, then run `npm install` and `npm run dev` in that copy. Open the local URL printed by the dev server.

| Starter | Try it |
| --- | --- |
| [React 19 + Vite](react-chat) | Ask “When are you open?” and change the answer in Chat.tsx. |
| [Next.js App Router](next-chat) | Type “Publish draft”. Cancel, ask again, apply and undo. |

Both use local examples. They need no keys or accounts. Reloading resets the example. Only the Next.js sample changes a draft label. It never publishes a document.

For live replies, [connect a server](../docs/provider-routing.md#shared-server). Check sign-in, usage limits and permissions on your server. Revalidate each change against the current user, resource and revision before saving it.

## shadcn

In an existing React project configured for shadcn, review [the component](react-chat/Chat.tsx) first. After the demo site is deployed, run

```sh
npx shadcn@latest add https://assistant.jugaaadi.com/r/assistant.json
```

Import the default component from the generated jugaaadi-chat file. The registry adds a client directive for Next.js. The chat uses its own stylesheet and does not require a Tailwind theme.
