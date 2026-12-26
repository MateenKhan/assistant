import { useMemo } from 'react';
import type { ChatEvent } from '../../../packages/assistant/src/chat-events';
import type { ChatTransport } from '../../../packages/assistant/src/browser/keys/chat-transport';
import { createChatsStore } from '../../../packages/assistant/src/browser/chats/chats-store';
import { MessageList } from '../../../packages/assistant/src/chat/messages/MessageList';
import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';
import { AssistantPanel, type MessagesView, type PanelWindowInput } from '../../../packages/assistant/src/chat/panel/AssistantPanel';
import { SAMPLE_ANSWER } from './chat-window-samples';

const WORD_MS = 40;
const FIRST_WORD_MS = 900;

const wait = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

const transport: ChatTransport = {
  async *send(_messages, options) {
    await wait(FIRST_WORD_MS, options?.signal);
    yield { type: 'model', provider: 'demo', model: 'Demo model' } satisfies ChatEvent;
    yield { type: 'sources', sources: [{ id: 'walkways', title: 'Planning guide: walkways and clearances', link: 'https://example.com/guides/walkways', kind: 'guide' }] };
    for (const word of SAMPLE_ANSWER.split(' ')) {
      await wait(WORD_MS, options?.signal);
      if (options?.signal?.aborted) {
        yield { type: 'error', code: 'aborted' };
        return;
      }
      yield { type: 'text', delta: `${word} ` };
    }
    yield { type: 'done' };
  },
};

const PAGES = [
  { id: '/guides/walkways', name: 'Walkways and clearances' },
  { id: '/guides/shelves', name: 'Shelf boards and spans' },
  { id: '/guides/paint', name: 'Repainting a room' },
];

const VOICE_TYPING = new URLSearchParams(window.location.search).get('voice') === 'typing' ? { dictationOnly: true } : undefined;

const MESSAGE_SETTINGS = { look: 'window', showTime: true } as const;

function Messages({ messages, streaming, actions, waiting, ask }: MessagesView) {
  const all = streaming && streaming.content !== '' ? [...messages, streaming] : messages;
  const shown = all.map<ChatMessage>((message) => ({
    id: message.id,
    kind: message.role === 'user' ? 'user' : 'assistant',
    text: message.content,
    sources: message.sources,
    at: message.at,
    helpful: message.helpful,
    stopped: message.stopped,
    images: message.files?.flatMap((file) => {
      const url = file.previewUrl ?? file.preview;
      return url ? [{ url, name: file.name }] : [];
    }),
  }));
  return (
    <MessageList
      messages={shown}
      streamingId={streaming?.id}
      settings={MESSAGE_SETTINGS}
      actions={actions}
      waiting={waiting}
      onAsk={ask}
      data-testid="chat-panel-messages"
    />
  );
}

export function ChatPanelPage() {
  const chats = useMemo(() => createChatsStore(transport, { backend: 'memory', keepPreviews: true }), []);
  const windowInput = useMemo<PanelWindowInput>(
    () => ({
      chats,
      settings: { assistantName: 'Jugaaadi Assistant' },
      loadMentions: () => Promise.resolve(PAGES),
    }),
    [chats],
  );
  return (
    <main className="demo-window-stage" data-testid="chat-panel-page">
      <AssistantPanel transport={transport} renderMessages={Messages} settings={VOICE_TYPING} window={windowInput} className="demo-window" />
    </main>
  );
}
