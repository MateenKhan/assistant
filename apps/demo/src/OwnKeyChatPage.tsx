import { useMemo, useState } from 'react';
import {
  AssistantPanel,
  MessageList,
  createBrowserModels,
  createKeyCheck,
  createKeyVault,
  createOwnKeyTransport,
  createServerGrounding,
  type AiSettingsInput,
  type MessagesView,
} from '@jugaaadi/assistant';

const GROUND_URL = '/api/assistant/ground';

type Shown = MessagesView['messages'][number];

function kindOf(message: Shown): 'user' | 'assistant' | 'notice' {
  if (message.role === 'user') return 'user';
  return message.notice ? 'notice' : 'assistant';
}

function Messages({ messages, streaming, ask }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  const shown = all.map((message) => ({
    id: message.id,
    kind: kindOf(message),
    text: message.content,
    ...(message.sources ? { sources: message.sources } : {}),
    ...(message.notice ? { notice: message.notice } : {}),
  }));
  return <MessageList messages={shown} streamingId={streaming?.id} onAsk={ask} />;
}

export function OwnKeyChatPage() {
  const [settings, setSettings] = useState<AiSettingsInput>({});
  const parts = useMemo(() => {
    const vault = createKeyVault({ databaseName: 'assistant-demo-own-key' });
    const models = createBrowserModels(vault);
    const ground = createServerGrounding({ url: GROUND_URL });
    return { vault, transport: createOwnKeyTransport(models, { ground }), keyCheck: createKeyCheck(vault, models) };
  }, []);
  const aiSettings = useMemo(
    () => ({ settings, vault: parts.vault, keyCheck: parts.keyCheck, onChange: setSettings, 'data-testid': 'own-key-settings' }),
    [settings, parts],
  );
  return (
    <main className="demo-page" data-testid="own-key-page">
      <AssistantPanel transport={parts.transport} renderMessages={Messages} aiSettings={aiSettings} />
    </main>
  );
}
