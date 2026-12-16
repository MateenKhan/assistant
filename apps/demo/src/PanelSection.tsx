import { useMemo, useRef, useState } from 'react';
import type { ChatEvent, ChatErrorCode } from '../../../packages/assistant/src/chat-events';
import type { ChatTransport } from '../../../packages/assistant/src/browser/keys/chat-transport';
import { AssistantPanel, type MessagesView } from '../../../packages/assistant/src/chat/panel/AssistantPanel';
import { IconButton } from '../../../packages/assistant/src/ui/IconButton';
import type { IconName } from '../../../packages/assistant/src/ui/icon-paths';

const CANNED = 'A wardrobe two metres wide usually takes three doors, each about sixty-six centimetres, so every door swings clear of the bed.';
const WORD_DELAY_MS = 60;
const RESET_HOURS = 3;

type Outcome = 'answer' | ChatErrorCode;

const TRIGGERS: readonly { outcome: ChatErrorCode; icon: IconName; label: string }[] = [
  { outcome: 'not_signed_in', icon: 'account', label: 'Next reply: not signed in' },
  { outcome: 'daily_limit', icon: 'coins', label: 'Next reply: daily limit reached' },
  { outcome: 'not_configured', icon: 'settings', label: 'Next reply: not configured' },
  { outcome: 'provider_down', icon: 'info', label: 'Next reply: every provider down' },
  { outcome: 'offline', icon: 'lock', label: 'Next reply: offline' },
];

const MENTIONS = [
  { id: 'kitchen', name: 'Kitchen cupboard' },
  { id: 'wardrobe', name: 'Wardrobe' },
  { id: 'shoe-rack', name: 'Shoe rack' },
];

const wait = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

type TransportWatch = { onAbort: () => void; onReset: (resetsAt: string) => void };

function fakeTransport(next: { current: Outcome }, watch: TransportWatch): ChatTransport {
  return {
    async *send(_messages, options) {
      const outcome = next.current;
      next.current = 'answer';
      options?.signal?.addEventListener('abort', watch.onAbort, { once: true });
      yield { type: 'model', provider: 'demo', model: 'Demo model' } satisfies ChatEvent;
      if (outcome !== 'answer') {
        const resetsAt = new Date(Date.now() + RESET_HOURS * 3_600_000).toISOString();
        watch.onReset(resetsAt);
        yield outcome === 'daily_limit' ? { type: 'error', code: outcome, resetsAt } : { type: 'error', code: outcome };
        return;
      }
      for (const word of CANNED.split(' ')) {
        await wait(WORD_DELAY_MS, options?.signal);
        if (options?.signal?.aborted) {
          yield { type: 'error', code: 'aborted' };
          return;
        }
        yield { type: 'text', delta: `${word} ` };
      }
      yield { type: 'done' };
    },
  };
}

function PlainMessages({ messages, streaming }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return (
    <ol className="demo-chat-messages" data-testid="demo-chat-messages">
      {all.map((message) => (
        <li key={message.id} data-testid={`demo-chat-${message.role}`}>
          {message.content}
        </li>
      ))}
    </ol>
  );
}

export function PanelSection() {
  const next = useRef<Outcome>('answer');
  const [aborts, setAborts] = useState(0);
  const [resetAt, setResetAt] = useState('');
  const transport = useMemo(
    () => fakeTransport(next, { onAbort: () => setAborts((count) => count + 1), onReset: setResetAt }),
    [],
  );
  return (
    <main className="demo-page" data-testid="panel-page">
      <div className="demo-row-items" data-testid="panel-triggers">
        {TRIGGERS.map((trigger) => (
          <IconButton
            key={trigger.outcome}
            icon={trigger.icon}
            aria-label={trigger.label}
            data-testid={`trigger-${trigger.outcome}`}
            onPress={() => {
              next.current = trigger.outcome;
            }}
          />
        ))}
      </div>
      <output data-testid="demo-transport-aborts">{aborts}</output>
      <output data-testid="demo-reset-at" hidden>{resetAt}</output>
      <AssistantPanel
        transport={transport}
        mentions={MENTIONS}
        model={{ name: 'Demo model', credits: 1 }}
        renderMessages={PlainMessages}
        onSignIn={() => undefined}
      />
    </main>
  );
}
