import { useMemo, useState } from 'react';
import {
  AssistantPanel,
  MessageList,
  createBrowserModels,
  createKeyCheck,
  createKeyVault,
  createOwnKeyTransport,
  type ActionHost,
  type ActionRow,
  type AiSettingsInput,
  type MessagesView,
} from '@jugaaadi/assistant';

const ACTIONS: readonly ActionRow[] = [
  {
    name: 'draw_room',
    description: 'Draw a room from its inner sizes.',
    parameters: {
      type: 'object',
      properties: { width: { type: 'number', minimum: 1, description: 'Width in feet.' }, length: { type: 'number', minimum: 1, description: 'Length in feet.' } },
      required: ['width', 'length'],
      additionalProperties: false,
    },
    label: ({ width, length }) => `Room ${String(width)} × ${String(length)} ft`,
  },
];

const FILE_KINDS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4', 'video/webm', 'video/quicktime'];

const BOX = {
  acceptedKinds: FILE_KINDS,
  acceptedLabel: 'pictures, PDF files and videos',
  maxFiles: 4,
  maxVideoBytes: 200 * 1024 * 1024,
  shrinkPicturesToPx: 1500,
  voiceOn: false,
} as const;

const OWN_KEY_ONLY: AiSettingsInput = { allowCredits: false, payWith: 'own-key', chooseInChat: true };

const WINDOW = { settings: { wider: false, taller: false } } as const;

function Messages({ messages, streaming, renderChanges, waiting }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return (
    <>
      {all.map((message) =>
        message.proposal ? (
          <div key={message.id}>{renderChanges(message)}</div>
        ) : (
          <MessageList
            key={message.id}
            settings={{ look: 'window' }}
            messages={[{ id: message.id, kind: message.role, text: message.content }]}
            streamingId={streaming?.id}
            waiting={message === streaming ? waiting : undefined}
          />
        ),
      )}
    </>
  );
}

export function OwnKeyFilesPage() {
  const [settings, setSettings] = useState<AiSettingsInput>(OWN_KEY_ONLY);
  const [rooms, setRooms] = useState<readonly string[]>([]);
  const parts = useMemo(() => {
    const vault = createKeyVault({ databaseName: 'assistant-demo-own-key-files' });
    const models = createBrowserModels(vault);
    return { vault, transport: createOwnKeyTransport(models, { actions: { rows: ACTIONS } }), keyCheck: createKeyCheck(vault, models) };
  }, []);
  const host = useMemo<ActionHost>(
    () => ({
      apply: async (change) => {
        setRooms((before) => [...before, change.label]);
        return change.label;
      },
      undo: async (label) => setRooms((before) => before.filter((room) => room !== label)),
    }),
    [],
  );
  const aiSettings = useMemo(
    () => ({ settings, vault: parts.vault, keyCheck: parts.keyCheck, onChange: setSettings, 'data-testid': 'own-key-settings' }),
    [settings, parts],
  );
  return (
    <main className="demo-page demo-files-page" data-testid="own-key-files-page">
      <p data-testid="rooms">{rooms.join(', ')}</p>
      <div className="demo-files-chat">
        <AssistantPanel
          transport={parts.transport}
          renderMessages={Messages}
          aiSettings={aiSettings}
          actionHost={host}
          settings={BOX}
          window={WINDOW}
        />
      </div>
    </main>
  );
}
