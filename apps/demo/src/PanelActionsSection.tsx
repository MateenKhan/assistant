import { useMemo, useRef, useState } from 'react';
import type { Proposal } from '../../../packages/assistant/src/actions/action-types';
import type { ActionHost } from '../../../packages/assistant/src/actions/apply-session';
import type { ChatTransport } from '../../../packages/assistant/src/browser/keys/chat-transport';
import type { KeyCheck } from '../../../packages/assistant/src/browser/keys/key-check';
import type { KeyVault } from '../../../packages/assistant/src/browser/keys/key-vault';
import { AssistantPanel, type MessagesView } from '../../../packages/assistant/src/chat/panel/AssistantPanel';
import type { AiSettingsInput } from '../../../packages/assistant/src/chat/settings/ai-settings-config';

type Wardrobe = { width: number };
type Token = { previous: number };

const START: Wardrobe = { width: 1800 };
const WIDER_TO = 2400;
const FALLBACK = 'Ask me to make it wider.';

function widerProposal(from: number): Proposal {
  return {
    changes: [{ id: 'width', action: 'set_width', args: { value: WIDER_TO }, label: 'Width', before: `${from} mm`, after: `${WIDER_TO} mm` }],
    assumptions: ['The wardrobe keeps its depth of 600 mm'],
    openQuestions: [],
    understoodWithoutAI: false,
  };
}

function fakeVault(): KeyVault {
  const keys = new Map<string, string>();
  const models = new Map<string, string | null>();
  let preferred: string | null = null;
  return {
    setKey: async (provider, apiKey) => void keys.set(provider, apiKey),
    removeKey: async (provider) => void keys.delete(provider),
    removeAll: async () => keys.clear(),
    hasKey: async (provider) => keys.has(provider),
    readKey: async (provider) => keys.get(provider) ?? null,
    savedProviders: async () => [...keys.keys()] as never,
    maskedKeys: async () =>
      [...keys.entries()].map(([provider, key]) => ({ provider: provider as never, lastFour: key.slice(-4), masked: `••••${key.slice(-4)}` })),
    defaultProvider: async () => preferred as never,
    setDefaultProvider: async (provider) => {
      preferred = provider;
    },
    preferredModel: async (provider) => models.get(provider) ?? null,
    setPreferredModel: async (provider, model) => void models.set(provider, model),
  };
}

const FAKE_CHECK: Pick<KeyCheck, 'checkSaved'> = {
  checkSaved: async (provider, options) => ({ provider, modelId: options?.modelId ?? 'demo', verdict: 'works', checkedAt: Date.now(), fromCache: false }),
};

function fakeServer(width: { current: number }): ChatTransport {
  return {
    async *send(messages) {
      const asked = messages.at(-1)?.content ?? '';
      yield { type: 'model', provider: 'demo', model: 'Demo model' };
      if (/wider/i.test(asked)) {
        yield { type: 'text', delta: 'Here is what I would change.' };
        yield { type: 'proposal', proposal: widerProposal(width.current) };
      } else {
        yield { type: 'text', delta: FALLBACK };
      }
      yield { type: 'done' };
    },
  };
}

function Messages({ messages, streaming, renderChanges }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return (
    <ol className="demo-chat-messages" data-testid="demo-chat-messages">
      {all.map((message) => (
        <li key={message.id} data-testid={message.proposal ? 'demo-chat-changes' : `demo-chat-${message.role}`}>
          {message.proposal ? renderChanges(message) : message.content}
        </li>
      ))}
    </ol>
  );
}

export function PanelActionsSection() {
  const [wardrobe, setWardrobe] = useState<Wardrobe>(START);
  const width = useRef(START.width);
  const [settings, setSettings] = useState<AiSettingsInput>({});
  const vault = useMemo(fakeVault, []);
  const transport = useMemo(() => fakeServer(width), []);
  const host = useMemo<ActionHost>(() => {
    const write = (next: number): void => {
      width.current = next;
      setWardrobe({ width: next });
    };
    return {
      apply: async (change) => {
        const token: Token = { previous: width.current };
        write(Number(change.args.value));
        return token;
      },
      undo: async (raw) => write((raw as Token).previous),
    };
  }, []);
  const aiSettings = useMemo(
    () => ({ settings, vault, keyCheck: FAKE_CHECK, onChange: setSettings, 'data-testid': 'demo-ai-settings' }),
    [settings, vault],
  );
  return (
    <main className="demo-page" data-testid="panel-actions-page">
      <p data-testid="demo-wardrobe">{`Wardrobe ${wardrobe.width} mm wide`}</p>
      <AssistantPanel transport={transport} renderMessages={Messages} actionHost={host} aiSettings={aiSettings} />
    </main>
  );
}
