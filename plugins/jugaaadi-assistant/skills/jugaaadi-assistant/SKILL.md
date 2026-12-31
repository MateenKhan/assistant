---
name: jugaaadi-assistant
description: Integrate @jugaaadi/assistant into a React 18 or 19 application, including local replies, approved actions and server-side model routing. Use for this package, not unrelated chatbots.
---

# Add Jugaaadi Assistant

Identify the host framework, installed version, package manager, existing authentication and desired actions. Preserve the host’s layout and naming. If the user only wants advice, explain the steps without editing.

1. Start with the [React starter](https://github.com/MateenKhan/assistant/tree/main/examples/react-chat) or [Next.js App Router example](https://github.com/MateenKhan/assistant/tree/main/examples/next-chat). Install `@jugaaadi/assistant` with the host's package manager. Import `@jugaaadi/assistant/styles.css` once.
2. Render `AssistantPanel` with a stable `ChatTransport` and `renderMessages`. Start with a local answer. For generated replies, use `createServerTransport({ url })` on the client and `createChatHandler` from `@jugaaadi/assistant/server` on the server. Verify sessions, limits and access there. Never put credentials in client code, examples, logs or chat.
3. For actions, use the host's existing validated commands and permissions. Render proposals with `renderChanges(message)` and supply `actionHost.apply` and `actionHost.undo`. Set explicit `ActionApprovals` rules. Use `always` for sensitive operations. Return null from resolve for unverified proposals. Approval never replaces server authorization. Invalidate stale proposals on account, resource or policy changes.
4. If search is requested, index only permitted pages and scope retrieval to the current site. Add a model only when needed. Keep any product vocabulary and business rules in the host.
5. Respect the host's test and deployment permissions. Verify the build, a local answer, cancellation without mutation, explicit approval, undo and a stale proposal where allowed. Report what was verified.

Check the installed declarations and [integration reference](https://github.com/MateenKhan/assistant/blob/main/docs/integration.md) before adding options. Do not publish, deploy or contact providers without the user's authorization.
