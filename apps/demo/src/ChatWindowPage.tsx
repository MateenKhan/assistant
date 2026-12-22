import { useCallback, useMemo, useRef, useState } from 'react';
import { Composer, type ComposerMessage } from '../../../packages/assistant/src/chat/composer/Composer';
import { COMPOSER_DEFAULTS, type ComposerSettings, type DraftKeeper } from '../../../packages/assistant/src/chat/composer/composer-settings';
import { useAttachments } from '../../../packages/assistant/src/chat/composer/use-attachments';
import { MessageList } from '../../../packages/assistant/src/chat/messages/MessageList';
import type { MessageActions } from '../../../packages/assistant/src/chat/messages/message-actions';
import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';
import type { ChatEntry } from '../../../packages/assistant/src/chat/window/chat-entry';
import { ChatWindow } from '../../../packages/assistant/src/chat/window/ChatWindow';
import { ContextRing } from '../../../packages/assistant/src/chat/window/ContextRing';
import type { WindowInfo } from '../../../packages/assistant/src/chat/window/InfoSheet';
import { LONG_QUESTION, SAMPLE_ANSWER, SAMPLE_CHATS, SAMPLE_MESSAGES } from './chat-window-samples';

const params = new URLSearchParams(window.location.search);
const STATE = params.get('state') ?? 'chat';
const THEME = params.get('theme') === 'dark' ? 'dark' : params.get('theme') === 'light' ? 'light' : 'auto';
const FRAME = params.get('frame') ?? 'page';
const CONTEXT = params.get('context');
const WORD_MS = 45;
const READ_MS = 700;

const MENTIONS = [
  { id: 'plan', name: 'Floor plan' },
  { id: 'budget', name: 'Budget sheet' },
  { id: 'list', name: 'Shopping list' },
];

const SETTINGS: ComposerSettings = {
  ...COMPOSER_DEFAULTS,
  look: 'window',
  showAttach: true,
  showMention: true,
  enterOnTouch: 'newline',
  maxFiles: 4,
  acceptedKinds: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  acceptedLabel: 'JPG, PNG, WebP pictures and PDF files',
  shrinkPicturesToPx: 1500,
  voiceOn: true,
  hideMicWhenUnsupported: false,
  placeholder: 'Ask anything',
};

const WINDOW_SETTINGS = {
  examples: [
    'How wide should a walkway between two counters be?',
    'Compare plywood and MDF for shelves',
    'What do I need to hang a heavy mirror?',
    'Plan a weekend to repaint one room',
  ],
};

const MESSAGE_SETTINGS = { look: 'window', showTime: true, answerAllows: { code: params.get('code') !== 'off' } } as const;

function startMessages(): Record<string, readonly ChatMessage[]> {
  const first = SAMPLE_CHATS[0]!.id;
  if (STATE === 'empty') return {};
  if (STATE === 'long') return { [first]: [...SAMPLE_MESSAGES.slice(0, 2), LONG_QUESTION, SAMPLE_MESSAGES[3]!] };
  return { [first]: SAMPLE_MESSAGES };
}

let made = 0;
const nextId = (): string => `demo-${(made += 1)}`;

export function ChatWindowPage() {
  const [chats, setChats] = useState<readonly ChatEntry[]>(STATE === 'empty' ? [{ id: 'new', name: '', lastUsedAt: Date.now() }] : SAMPLE_CHATS);
  const [activeId, setActiveId] = useState<string | null>(STATE === 'empty' ? 'new' : SAMPLE_CHATS[0]!.id);
  const [byChat, setByChat] = useState(startMessages);
  const [waiting, setWaiting] = useState<string | undefined>(undefined);
  const [streamingId, setStreamingId] = useState<string | undefined>(undefined);
  const [closed, setClosed] = useState(false);
  const run = useRef<{ stop: () => void } | null>(null);
  const draftText = useRef(new Map<string, string>());
  const attachments = useAttachments(SETTINGS);
  const messages = (activeId ? byChat[activeId] : undefined) ?? [];
  const context = CONTEXT === null ? Math.min(0.97, 0.55 + messages.length * 0.04) : Number(CONTEXT);

  const patch = useCallback((chatId: string, change: (list: readonly ChatMessage[]) => readonly ChatMessage[]) => {
    setByChat((all) => ({ ...all, [chatId]: change(all[chatId] ?? []) }));
  }, []);

  const answer = useCallback(
    (chatId: string) => {
      run.current?.stop();
      const id = nextId();
      const words = SAMPLE_ANSWER.split(' ');
      let at = 0;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (stopped: boolean): void => {
        clearTimeout(timer);
        run.current = null;
        setWaiting(undefined);
        setStreamingId(undefined);
        if (stopped) patch(chatId, (list) => list.map((message) => (message.id === id ? { ...message, stopped: true } : message)));
      };
      const step = (): void => {
        if (at === 0) {
          setWaiting(undefined);
          setStreamingId(id);
          patch(chatId, (list) => [...list, { id, kind: 'assistant', text: '', at: Date.now(), model: { name: 'Demo model' } }]);
        }
        at += 1;
        patch(chatId, (list) => list.map((message) => (message.id === id ? { ...message, text: words.slice(0, at).join(' ') } : message)));
        if (at >= words.length) finish(false);
        else timer = setTimeout(step, WORD_MS);
      };
      setWaiting('Reading your question');
      timer = setTimeout(() => {
        setWaiting('Looking in the guides');
        timer = setTimeout(step, READ_MS);
      }, READ_MS);
      run.current = { stop: () => finish(at > 0) };
    },
    [patch],
  );

  const ask = useCallback(
    (text: string) => {
      if (!activeId) return;
      patch(activeId, (list) => [...list, { id: nextId(), kind: 'user', text, at: Date.now() }]);
      setChats((all) => all.map((chat) => (chat.id === activeId && chat.name === '' ? { ...chat, name: 'New question', title: text.slice(0, 80) } : chat)));
      answer(activeId);
    },
    [activeId, answer, patch],
  );

  const actions = useMemo<MessageActions>(
    () => ({
      onFeedback: (id, helpful) =>
        activeId && patch(activeId, (list) => list.map((message) => (message.id === id ? { ...message, helpful: helpful ?? undefined } : message))),
      onAnswerAgain: (id) => {
        if (!activeId) return;
        patch(activeId, (list) => list.slice(0, list.findIndex((message) => message.id === id)));
        answer(activeId);
      },
      onEditQuestion: (id, text) => {
        if (!activeId) return;
        patch(activeId, (list) => [...list.slice(0, list.findIndex((message) => message.id === id)), { id: nextId(), kind: 'user', text, at: Date.now() }]);
        answer(activeId);
      },
    }),
    [activeId, answer, patch],
  );

  const drafts = useMemo<DraftKeeper>(
    () => ({ key: activeId ?? '', get: (key) => draftText.current.get(key) ?? '', set: (key, text) => void draftText.current.set(key, text) }),
    [activeId],
  );

  const info: WindowInfo | null = useMemo(() => {
    const chat = chats.find((entry) => entry.id === activeId);
    if (!chat) return null;
    return {
      name: chat.name || 'New chat',
      title: chat.title,
      summary: messages.length > 0 ? 'Asked how wide a walkway should be and how to fix a narrow one; got sizes, a small table and three fixes in order of cost.' : null,
      models: ['Demo model'],
      messages: messages.length,
      startedAt: chat.lastUsedAt - 3_600_000,
      lastUsedAt: chat.lastUsedAt,
      context,
    };
  }, [chats, activeId, messages.length, context]);

  const removeChat = (id: string): (() => void) => {
    const before = chats;
    const beforeActive = activeId;
    const left = chats.filter((chat) => chat.id !== id);
    setChats(left);
    if (id === activeId) setActiveId(left[0]?.id ?? null);
    return () => {
      setChats(before);
      setActiveId(beforeActive);
    };
  };

  if (closed) {
    return (
      <main className="demo-page" data-testid="chat-window-closed">
        <p className="demo-quiet">The chat is closed.</p>
      </main>
    );
  }

  return (
    <main className="demo-window-stage" data-frame={FRAME} data-testid="chat-window-page">
      <ChatWindow
        chats={chats}
        activeId={activeId}
        empty={messages.length === 0}
        info={info}
        mode={THEME}
        settings={WINDOW_SETTINGS}
        className="demo-window"
        busyIds={streamingId && activeId ? [activeId] : undefined}
        onOpen={setActiveId}
        onNew={() => {
          const id = nextId();
          setChats((all) => [{ id, name: '', lastUsedAt: Date.now() }, ...all]);
          setActiveId(id);
        }}
        onRename={(id, name) => setChats((all) => all.map((chat) => (chat.id === id ? { ...chat, name } : chat)))}
        onPin={(id, on) => setChats((all) => all.map((chat) => (chat.id === id ? { ...chat, pinned: on } : chat)))}
        onDelete={removeChat}
        onClear={(id) => {
          const before = byChat[id] ?? [];
          patch(id, () => []);
          return () => patch(id, () => before);
        }}
        onExport={() => undefined}
        onOpenSettings={() => undefined}
        onClose={() => setClosed(true)}
        onAsk={ask}
        composer={
          <Composer
            settings={SETTINGS}
            busy={waiting !== undefined || streamingId !== undefined}
            attachments={attachments}
            mentions={MENTIONS}
            model={{ name: 'Demo model' }}
            tools={<ContextRing value={context} />}
            drafts={drafts}
            lastQuestion={() => [...messages].reverse().find((message) => message.kind === 'user')?.text}
            onSend={(message: ComposerMessage) => ask(message.text)}
            onStop={() => run.current?.stop()}
            data-testid="chat-window-composer"
          />
        }
      >
        <MessageList
          messages={messages}
          streamingId={streamingId}
          settings={MESSAGE_SETTINGS}
          actions={actions}
          waiting={waiting}
          onAsk={ask}
          data-testid="chat-window-messages"
        />
      </ChatWindow>
    </main>
  );
}
