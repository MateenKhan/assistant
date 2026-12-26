import { IDBFactory } from 'fake-indexeddb';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBrowserModels } from '../../browser/keys/browser-models';
import type { ChatMessage, ChatTransport } from '../../browser/keys/chat-transport';
import { createKeyCheck } from '../../browser/keys/key-check';
import { createKeyVault, type KeyVault } from '../../browser/keys/key-vault';
import { checkFile, kindsTaken, onlyShown } from '../composer/file-check';
import { MessageList } from '../messages/MessageList';
import { AssistantPanel } from '../panel/AssistantPanel';

const MEGABYTE = 1024 * 1024;
const READS_MP4 = { acceptedKinds: ['image/*', 'video/mp4'], allowVideos: true } as const;
const SENT = new File(['film'], 'sent.mp4', { type: 'video/mp4' });
const SHOWN = new File(['film'], 'shown.webm', { type: 'video/webm' });
const BOX = 'assistant-panel-composer';

let host: HTMLDivElement;
let root: Root;
let vault: KeyVault;
let asked: ChatMessage[][];

const transport: ChatTransport = {
  reads: { blobs: true },
  async *send(messages) {
    asked.push(messages);
    yield { type: 'text', delta: 'A hall.' };
    yield { type: 'done' };
  },
};

const find = (id: string): HTMLElement | null => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const settle = (): Promise<void> => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))));

async function add(...files: File[]): Promise<void> {
  const input = find(`${BOX}-attach-input`) as HTMLInputElement;
  Object.defineProperty(input, 'files', { configurable: true, value: files });
  act(() => void input.dispatchEvent(new Event('change', { bubbles: true })));
  await settle();
}

async function send(): Promise<void> {
  act(() => find(`${BOX}-send`)!.click());
  await settle();
}

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  URL.createObjectURL = (file) => `blob:test/${(file as File).name}`;
  URL.revokeObjectURL = () => undefined;
  asked = [];
  vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'shown-or-sent' });
  await vault.setKey('anthropic', 'planted-key-value');
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root.render(
      <AssistantPanel
        transport={transport}
        renderMessages={({ messages }) => <MessageList messages={messages.map((message) => ({ id: message.id, kind: message.role, text: message.content }))} />}
        settings={READS_MP4}
        window={{}}
        aiSettings={{ vault, keyCheck: createKeyCheck(vault, createBrowserModels(vault)), onChange: () => undefined, settings: { allowCredits: false, payWith: 'own-key', chooseInChat: true } }}
      />,
    ),
  );
  await settle();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('a video is either sent to the AI or only shown', () => {
  it('a kind named in acceptedKinds asks for a model that reads it, and is not called one that only shows', async () => {
    await add(SENT);
    expect(find(`${BOX}-note`)?.textContent).toContain('can read a video');
    expect(find(`${BOX}-video-note`)).toBeNull();
  });

  it('any other kind only shows: no key is asked for', async () => {
    await add(SHOWN);
    expect(find(`${BOX}-video-note`)?.textContent).toBe('The AI cannot watch a video. It only shows in the chat.');
    expect(find(`${BOX}-note`)).toBeNull();
  });

  it('only the first kind leaves the device, also with the next question', async () => {
    await add(SHOWN, SENT);
    await send();
    expect(asked[0]?.[0]?.files?.map((file) => file.name)).toEqual(['sent.mp4']);
    await add(SHOWN);
    await send();
    expect(asked).toHaveLength(1);
    await add(new File(['x'], 'door.png', { type: 'image/png' }));
    await send();
    expect(asked[1]?.map((message) => message.files?.map((file) => file.name) ?? message.content)).toEqual([['sent.mp4'], 'A hall.', ['door.png']]);
  });
});

describe('the limits of a video', () => {
  const rules = { ...READS_MP4, acceptedLabel: 'files', maxFileBytes: 10 * MEGABYTE };
  const video = (type: string, megabytes: number) => ({ name: 'walk', type, size: megabytes * MEGABYTE });

  it('are 100 MB for one that only shows and maxFileBytes for one that is sent, unless maxVideoBytes says more', () => {
    expect([video('video/webm', 100), video('video/webm', 101), video('video/mp4', 10), video('video/mp4', 11)].map((file) => checkFile(file, rules).ok)).toEqual([true, false, true, false]);
    expect([video('video/webm', 21), video('video/mp4', 20)].map((file) => checkFile(file, { ...rules, maxVideoBytes: 20 * MEGABYTE }).ok)).toEqual([false, true]);
  });

  it('let nothing in when allowVideos is off', () => {
    expect(checkFile(video('video/webm', 1), { ...rules, allowVideos: false }).ok).toBe(false);
    expect(onlyShown('video/webm', { ...rules, allowVideos: false })).toBe(false);
    expect(kindsTaken({ acceptedKinds: ['image/*'] })).toEqual(['image/*']);
    expect(kindsTaken(READS_MP4)).toEqual(['image/*', 'video/mp4', 'video/*']);
  });
});
