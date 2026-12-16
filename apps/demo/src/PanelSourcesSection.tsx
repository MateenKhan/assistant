import { useMemo, useState } from 'react';
import type { ChatEvent, ChatSource } from '../../../packages/assistant/src/chat-events';
import type { ChatTransport } from '../../../packages/assistant/src/browser/keys/chat-transport';
import { AssistantPanel, type MessagesView } from '../../../packages/assistant/src/chat/panel/AssistantPanel';
import type { PanelMessage } from '../../../packages/assistant/src/chat/panel/conversation-store';
import { MessageList } from '../../../packages/assistant/src/chat/messages/MessageList';
import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';

const SHELF_SOURCES: ChatSource[] = [
  { id: 'add-shelf', title: 'Adding a shelf', link: 'https://example.com/help/add-shelf', kind: 'help' },
  { id: 'toolbar', title: 'The toolbar along the top', kind: 'page' },
];

const NEAREST_SOURCES: ChatSource[] = [
  { id: 'getting-started', title: 'Getting started', link: 'https://example.com/help/getting-started', kind: 'help' },
  { id: 'all-help', title: 'Every help page', link: 'https://example.com/help', kind: 'help' },
];

const OFF_TOPIC_SUGGESTIONS = ['where is the shelf button', 'how do I add a door', 'how do I change the width'];

const REPLIES: readonly { match: RegExp; events: ChatEvent[] }[] = [
  {
    match: /shelf button/i,
    events: [
      { type: 'sources', sources: SHELF_SOURCES },
      { type: 'text', delta: 'Press the shelf button in the toolbar, then tap where the shelf should go.' },
    ],
  },
  {
    match: /weather/i,
    events: [{ type: 'notice', reason: 'off_topic', text: 'I can only help with designing in this app.', suggestions: OFF_TOPIC_SUGGESTIONS }],
  },
  {
    match: /zzqq/i,
    events: [
      { type: 'notice', reason: 'not_found', text: 'Nothing in the help matches that. These pages may help.' },
      { type: 'sources', sources: NEAREST_SOURCES },
    ],
  },
];

const FALLBACK: ChatEvent[] = [{ type: 'text', delta: 'Ask where a button is, or how to change a size.' }];

function helpServer(onSent: (roles: string) => void): ChatTransport {
  return {
    async *send(messages) {
      onSent(messages.map((message) => `${message.role}:${message.content}`).join('|'));
      const asked = messages.at(-1)?.content ?? '';
      yield { type: 'model', provider: 'demo', model: 'Demo model' };
      for (const event of REPLIES.find((reply) => reply.match.test(asked))?.events ?? FALLBACK) yield event;
      yield { type: 'done' };
    },
  };
}

function toChatMessage(message: PanelMessage): ChatMessage {
  const kind = message.role === 'user' ? 'user' : message.notice ? 'notice' : 'assistant';
  return {
    id: message.id,
    kind,
    text: message.content,
    ...(message.sources ? { sources: message.sources } : {}),
    ...(message.notice ? { notice: message.notice } : {}),
  };
}

function HelpMessages({ messages, streaming, ask }: MessagesView) {
  const shown = useMemo(() => (streaming ? [...messages, streaming] : messages).map(toChatMessage), [messages, streaming]);
  return <MessageList messages={shown} streamingId={streaming?.id} onAsk={ask} data-testid="sources-messages" />;
}

const renderHelpMessages = (view: MessagesView) => <HelpMessages {...view} />;

export function PanelSourcesSection() {
  const [sent, setSent] = useState('');
  const transport = useMemo(() => helpServer(setSent), []);
  return (
    <main className="demo-page" data-testid="panel-sources-page">
      <output data-testid="demo-sources-wire" hidden>
        {sent}
      </output>
      <AssistantPanel transport={transport} renderMessages={renderHelpMessages} />
    </main>
  );
}
