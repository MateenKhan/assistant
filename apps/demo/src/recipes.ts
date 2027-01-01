import { readFileSync } from 'node:fs';

export const SITE = 'https://assistant.jugaaadi.com';
export const PROJECT = 'https://github.com/MateenKhan/assistant';
export const STARTER = 'https://stackblitz.com/github/MateenKhan/assistant/tree/main/examples/';
export const INSTALL = 'npm install @jugaaadi/assistant';

export type Recipe = {
  path: string;
  title: string;
  intro: string;
  steps: string[];
  code: string;
  example: string;
  label: string;
  note: string;
};

const CHAT = `import { AssistantPanel, type ChatTransport } from '@jugaaadi/assistant';
import '@jugaaadi/assistant/styles.css';

export function Chat({ transport }: { transport: ChatTransport }) {
  return <AssistantPanel transport={transport}
    renderMessages={({ messages, streaming }) => (
      <div role="log">
        {messages.map(m => <p key={m.id}>{m.content}</p>)}
        {streaming && <p>{streaming.content}</p>}
      </div>
    )} />;
}`;

export const RECIPES: Recipe[] = [
  {
    path: 'react-ai-chat', title: 'Add AI chat to a React app',
    intro: 'Mount a chat panel in React 18 or 19. Keep your existing layout and choose how replies appear.',
    steps: ['Install the package in your app.', 'Save the component below as Chat.tsx.', 'Pass a stable transport from your app. It delivers reply events to the panel.'],
    code: CHAT, example: '/try/', label: 'Try the chat panel',
    note: 'The panel keeps the conversation in memory. Creating a new transport on every render resets that conversation.',
  },
  {
    path: 'free-ai-assistant', title: 'Build a free, open-source assistant',
    intro: 'Answer frequent questions from a small help page before paying for a model call.',
    steps: ['Write one answer that every visitor can read.', 'On your Node server, create the search index once.', 'Look up a question and show the matching page, or ask for more detail.'],
    code: `import { createKnowledgeSearch } from '@jugaaadi/assistant/server';

const search = createKnowledgeSearch({ entries: [{
  id: 'returns', kind: 'how-to', title: 'Return an order',
  text: 'Open Orders, pick an item and select Return.',
  keywords: ['returns', 'refund']
}] });
const result = await search.search('return an order');
console.log(result.matches[0]?.entry.text);`,
    example: '/search', label: 'Try search with sample pages',
    note: 'The library is MIT licensed. This example uses word matching. Hosting and optional model services may cost extra.',
  },
  {
    path: 'ai-action-approvals', title: 'Ask before AI changes your app',
    intro: 'Let a visitor review a proposed change, dismiss it or undo it after applying.',
    steps: ['Define an ID and risk level for each operation.', 'Pass the policy as approvals and your validated apply and undo handlers as actionHost.', 'Show proposals with renderChanges(message). Require a separate confirmation for publishing.'],
    code: `import type { ActionApprovals } from '@jugaaadi/assistant';

const approvals: ActionApprovals = {
  rules: [{ id: 'publish', label: 'Publish draft', level: 'always' }],
  resolve: () => null,
};`,
    example: '/try/', label: 'Review a sample draft',
    note: 'This policy gives no automatic permission. Your server must still check the user, target, arguments and current revision.',
  },
  {
    path: 'multilingual-chatbot', title: 'Give your chatbot more languages',
    intro: 'Translate controls separately from the answers your site provides. Start with one visitor question in two languages.',
    steps: ['Give each translation the same text key.', 'Pass the selected language file in the panel’s languages array.', 'Translate your public help content and try real questions in each language.'],
    code: `import type { LanguageFile } from '@jugaaadi/assistant';

const hindi: LanguageFile = {
  version: 1, language: 'hi', direction: 'ltr',
  strings: { 'example.hours': 'आप कब खुले हैं?' }
};`,
    example: '/cards?lang=hi', label: 'Open the Hindi card example',
    note: 'The sample key belongs to your app. Use matching built-in keys to translate library labels. A language file alone cannot translate your knowledge base.',
  },
  {
    path: 'free-llm-routing', title: 'Switch AI providers at a free-tier limit',
    intro: 'Set a priority order for eligible providers and keep paid accounts in a separate pool.',
    steps: ['Create one browser pool for the current user.', 'Show ProviderSettings and enable two permitted free-tier models.', 'Pass transport to the chat panel. Check limits and data policies before sending a real prompt.'],
    code: `import { createDevicePool } from '@jugaaadi/assistant/routing/device';
import { ProviderSettings } from '@jugaaadi/assistant/routing/settings';

const pool = await createDevicePool({ namespace: 'my-chat', defaultFreeOnly: true });
const transport = pool.transport();
const settings = <ProviderSettings pool={pool} />;`,
    example: '/providers.html', label: 'Explore provider settings',
    note: 'On a limit before the first reply, the same prompt may reach another provider. Partial replies are never replayed. Use a server for site-owned credentials.',
  },
  {
    path: 'self-hosted-embeddings', title: 'Search public pages by meaning',
    intro: 'Use a self-hosted embedding model to find a help page even when a visitor uses different words.',
    steps: ['Choose a compatible model service and configure its base URL on your server.', 'Create an embedder with the right model and query instructions.', 'Store vectors by site and page ID. Rebuild them if the model changes.'],
    code: `import { createHttpEmbedder, HARRIER_QUERY_PROMPT } from '@jugaaadi/assistant/server';

const embedder = createHttpEmbedder({
  baseUrlName: 'EMBEDDINGS_BASE_URL',
  apiKeyName: 'EMBEDDINGS_API_KEY',
  model: 'microsoft/harrier-oss-v1-0.6b',
  queryPrefix: HARRIER_QUERY_PROMPT,
});`,
    example: PROJECT + '/blob/main/docs/get-started.md#find-similar-meanings-across-languages', label: 'Build a local search index',
    note: 'The model creates vectors. Your app stores them. Keep private pages out of a public index and enforce access checks before retrieval.',
  },
  {
    path: 'ai-video-editor', title: 'Add a video editor to React',
    intro: 'Load the editor on a dedicated screen and leave its assets out of pages that only need chat.',
    steps: ['Import the video editor and its stylesheet from the add-on.', 'Give the editor a container with a visible height.', 'Try a short clip and review export settings before saving.'],
    code: `import { VideoEditor } from '@jugaaadi/assistant/video-editor';
import '@jugaaadi/assistant/video-editor.css';

export function Editor() {
  return <div style={{ height: '90dvh' }}><VideoEditor /></div>;
}`,
    example: '/video-editor', label: 'Open the editor',
    note: 'Editing a clip and asking a model about a video are separate features. Model analysis requires a compatible provider.',
  },
  {
    path: 'ai-chat-without-api-key', title: 'Try chat without an API key',
    intro: 'Return a local answer to “When are you open?” before connecting any model.',
    steps: ['Create Chat.tsx in a React project.', 'Paste the example below and render <Chat />.', 'Ask about opening hours, then change the answer and try again.'],
    code: readFileSync(new URL('../../../examples/react-chat/Chat.tsx', import.meta.url), 'utf8'),
    example: STARTER + 'react-chat?file=Chat.tsx', label: 'Edit the starter on StackBlitz',
    note: 'This is deterministic sample logic. It does not generate AI answers or send questions to a provider.',
  },
  {
    path: 'react-ai-chat-with-voice', title: 'Add voice input to React chat',
    intro: 'Let people dictate a question and review their words before sending it.',
    steps: ['Use HTTPS or localhost in a browser with speech recognition.', 'Pass these settings to AssistantPanel.', 'Allow microphone access, dictate a short sentence and check the transcript.'],
    code: `import type { AssistantPanelProps } from '@jugaaadi/assistant';

const settings: AssistantPanelProps['settings'] = {
  voiceOn: true, dictationOnly: true,
  handsFree: false, readAloud: 'never',
  hideMicWhenUnsupported: true,
};`,
    example: '/voice', label: 'Explore the voice controls',
    note: 'Always keep typing available. Speech recognition can use a browser vendor’s service. Tell users how audio is processed.',
  },
  {
    path: 'build-your-own-ai-assistant', title: 'Build an assistant for your website',
    intro: 'Start with one useful question and one reversible action. Add a model once you know where it helps.',
    steps: ['Pick a public help page and a question it answers.', 'Define the actions your website can perform. Reuse its sign-in and plan checks.', 'Set the theme and access policy, then try an answer, a cancellation and an undo.'],
    code: `import { resolveAssistantConfig } from '@jugaaadi/assistant';

const config = resolveAssistantConfig({
  themeMode: 'auto',
  chatAccess: 'signed-in',
  features: { files: false },
});`,
    example: '/try/', label: 'Try a reversible action',
    note: 'Use config.themeMode on the panel and enforce config.chatAccess on the server. UI settings alone cannot enforce sign-in.',
  },

  {
    path: 'guides/react-19-ai-chat', title: 'Start React 19 chat with Vite',
    intro: 'Run a small React 19 project and change its answer without configuring a backend.',
    steps: ['Open the starter or copy examples/react-chat into a new directory.', 'Use Node 22.12 or later. Install dependencies and start Vite.', 'Edit Chat.tsx to answer a question about your own business.'],
    code: 'npm install\nnpm run dev', example: STARTER + 'react-chat?file=Chat.tsx', label: 'Run React 19 in StackBlitz',
    note: 'Run these commands inside the starter directory. Copy Chat.tsx into an existing React app if you already have one.',
  },
  {
    path: 'guides/human-in-the-loop-tool-approvals', title: 'Keep a person in control of AI tools',
    intro: 'Separate automatic formatting from actions that require full access or a fresh confirmation.',
    steps: ['Give each action a stable ID. Use always for irreversible actions.', 'Resolve only a single verified request for the active account and resource.', 'Change the policy when the account or resource changes. Reject stale requests on the server.'],
    code: `import type { ApprovalRule } from '@jugaaadi/assistant';

const rules: ApprovalRule[] = [
  { id: 'format', label: 'Format text', level: 'auto' },
  { id: 'rename', label: 'Rename draft', level: 'full' },
  { id: 'publish', label: 'Publish draft', level: 'always' },
];`,
    example: '/try/', label: 'Try Full access with a protected action',
    note: 'Custom mode can opt into auto and full actions. A rule marked always must still ask. Pick Full access, then type “Publish draft”.',
  },
  {
    path: 'guides/express-node-ai-assistant', title: 'Connect React chat to Express and Node',
    intro: 'Stream replies through the server that already checks who is signed in to your app.',
    steps: ['Install Express and its types. Mount this route before any JSON body parser.', 'Supply a session lookup that returns { userId, planId } for a verified session or null. Set provider credentials on the server only.', 'In React, pass createServerTransport({ url: "/chat" }) as the transport.'],
    code: `import express from 'express';
import { createChatHandler, toNodeHandler, type ChatHandlerOptions } from '@jugaaadi/assistant/server';

export function createApp(authorize: NonNullable<ChatHandlerOptions['authorize']>) {
  const app = express();
  const handler = createChatHandler({
    chatAccess: 'signed-in', authorize,
    chain: [{ provider: 'google' }],
  });
  app.post('/chat', toNodeHandler(handler));
  return app;
}`,
    example: PROJECT + '/blob/main/docs/provider-routing.md#shared-server', label: 'Read the server setup',
    note: 'The route reads the request stream. Limit request size and usage before forwarding it. Never accept a client-supplied account ID as proof of identity.',
  },
  {
    path: 'guides/save-react-chat-history', title: 'Save chat history in React',
    intro: 'Save new questions and answers to your server in the background. You choose which messages and files to keep.',
    steps: [
      'Tell people who can read their chats. Start with text only. Sync is off by default.',
      'Create POST /api/chat-history on your server. Check the session and chat ownership. Save each message once per account, chatId and message id. Return success only after saving.',
      'Use the same chat store as your panel. Call const disconnect = saveChats(chats) once per session. Call disconnect() before switching accounts or leaving the page.',
    ],
    code: `import { connectChatSync, type createChatsStore } from '@jugaaadi/assistant';

export function saveChats(chats: ReturnType<typeof createChatsStore>) {
  return connectChatSync(chats, {
    enabled: true,
    batchSize: 8,
    roles: ['user', 'assistant'],
    files: 'none',
    async send(batch, signal) {
      const response = await fetch('/api/chat-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
        redirect: 'error',
        signal,
      });
      if (!response.ok) throw new Error('Chat was not saved');
    },
  });
}`,
    example: PROJECT + '/blob/main/docs/storage.md', label: 'Set private file limits',
    note: 'Retries stay in memory. To survive a reload, use subscribeChatBatches with a separate local queue for each account. For images and PDFs, upload originals separately and enforce size and storage limits on the server. Keep bucket credentials there.',
  },
  {
    path: 'guides/nextjs-ai-chat-panel', title: 'Use an AI chat panel in Next.js',
    intro: 'Keep browser controls in a client component and server secrets outside the React bundle.',
    steps: ['Start with the App Router example. Import the stylesheet in app/layout.js.', 'Keep the client directive first in app/page.js. Create a stable transport.', 'For live replies, replace the sample transport with the code below and supply an authenticated server route at /chat.'],
    code: `'use client';

import { createServerTransport } from '@jugaaadi/assistant';

export const transport = createServerTransport({ url: '/chat' });`,
    example: STARTER + 'next-chat?file=app/page.js', label: 'Open the Next.js starter',
    note: 'The starter runs without a server route. The transport shown here is for the later step when your own route is ready.',
  },
];
