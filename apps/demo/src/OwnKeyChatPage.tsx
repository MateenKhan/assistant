import { useMemo, useState } from 'react';
import {
  AssistantPanel,
  MessageList,
  createBrowserModels,
  createKeyCheck,
  createKeyVault,
  createOwnKeyTransport,
  type AiSettingsInput,
  type MessagesView,
} from '@jugaaadi/assistant';

function Messages({ messages, streaming }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return (
    <MessageList
      messages={all.map((message) => ({ id: message.id, kind: message.role, text: message.content }))}
      streamingId={streaming?.id}
    />
  );
}

export function OwnKeyChatPage() {
  const [settings, setSettings] = useState<AiSettingsInput>({});
  const parts = useMemo(() => {
    const vault = createKeyVault({ databaseName: 'assistant-demo-own-key' });
    const models = createBrowserModels(vault);
    return { vault, transport: createOwnKeyTransport(models), keyCheck: createKeyCheck(vault, models) };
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
