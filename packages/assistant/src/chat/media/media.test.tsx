import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatTransport } from '../../browser/keys/chat-transport';
import { MessageList } from '../messages/MessageList';
import type { ChatMessage, MessageLook } from '../messages/message-types';
import { AssistantPanel, type AssistantPanelProps } from '../panel/AssistantPanel';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  URL.createObjectURL = (file) => `blob:test/${(file as File).name}`;
  URL.revokeObjectURL = () => undefined;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const find = (id: string): HTMLElement | null => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

const show = (children: ReactNode): void => act(() => root.render(children));
const press = (id: string): void => act(() => must(id).click());
const key = (id: string, name: string): void => act(() => void must(id).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })));
const settle = (): Promise<void> => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));

const PICTURES = ['plan.png', 'wall.jpg', 'floor.webp'].map((name) => ({ name, url: `https://example.com/${name}` }));
const VIDEO = { name: 'walk.mp4', url: 'blob:https://example.com/1' };
const question = (more: Partial<ChatMessage>): ChatMessage => ({ id: 'q', kind: 'user', text: 'Look', ...more });

describe('a picture in a message', () => {
  it.each<MessageLook>(['classic', 'window'])('opens large in the %s look, and the next and the one before are one press away', (look) => {
    show(<MessageList messages={[question({ images: PICTURES })]} settings={{ look }} />);
    expect(find('message-media-view')).toBeNull();
    press('message-image-1-open');
    const view = must('message-media-view');
    expect(view.getAttribute('aria-label')).toBe('wall.jpg');
    expect(must('message-media-view-picture').getAttribute('src')).toBe('https://example.com/wall.jpg');
    expect(must('message-media-view-place').textContent).toBe('2 of 3');
    press('message-media-view-next');
    expect(must('message-media-view').getAttribute('aria-label')).toBe('floor.webp');
    press('message-media-view-next');
    expect(must('message-media-view').getAttribute('aria-label')).toBe('plan.png');
    key('message-media-view', 'ArrowLeft');
    expect(must('message-media-view').getAttribute('aria-label')).toBe('floor.webp');
    press('message-media-view-close');
    expect(find('message-media-view')).toBeNull();
  });

  it('closes with Escape and leaves the chat around it open', () => {
    const outside = vi.fn();
    show(
      <div onKeyDown={outside}>
        <MessageList messages={[question({ images: PICTURES.slice(0, 1) })]} />
      </div>,
    );
    press('message-image-0-open');
    expect(find('message-media-view-next')).toBeNull();
    key('message-media-view', 'Escape');
    expect(find('message-media-view')).toBeNull();
    expect(outside).not.toHaveBeenCalled();
  });

  it('is a name alone when it is gone or has an address that is not safe', () => {
    show(<MessageList messages={[question({ images: [{ name: 'old.png', url: '' }, { name: 'bad.png', url: 'javascript:alert(1)' }], videos: [{ name: 'gone.mp4', url: '' }] })]} />);
    expect(host.querySelector('img, video')).toBeNull();
    for (const name of ['old.png', 'bad.png', 'gone.mp4']) expect(must('user-message').textContent).toContain(name);
    expect(find('message-image-0-open')).toBeNull();
  });
});

describe('a video in a message', () => {
  it.each<MessageLook>(['classic', 'window'])('plays in its place with the controls of the browser in the %s look', (look) => {
    show(<MessageList messages={[question({ videos: [VIDEO] })]} settings={{ look }} />);
    const video = must('message-video-0') as HTMLVideoElement;
    expect(video.tagName).toBe('VIDEO');
    expect(video.controls).toBe(true);
    expect(video.autoplay).toBe(false);
    expect(video.preload).toBe('metadata');
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(video.getAttribute('aria-label')).toBe('walk.mp4');
  });

  it('says so when the browser cannot play it', () => {
    show(<MessageList messages={[question({ videos: [VIDEO] })]} />);
    act(() => void must('message-video-0').dispatchEvent(new Event('error')));
    expect(find('message-video-0')).toBeNull();
    expect(must('message-video-0-problem').textContent).toBe('walk.mp4: this browser cannot play this video.');
  });
});

describe('attaching a video', () => {
  const sent: unknown[] = [];
  const transport: ChatTransport = {
    async *send(messages) {
      sent.push(messages);
      yield { type: 'done' };
    },
  };
  const panel = (more: Partial<AssistantPanelProps>): ReactNode => <AssistantPanel transport={transport} renderMessages={() => null} window={{}} {...more} />;
  const add = (...files: File[]): void => {
    const picker = must('assistant-panel-composer-attach-input') as HTMLInputElement;
    Object.defineProperty(picker, 'files', { value: files, configurable: true });
    act(() => void picker.dispatchEvent(new Event('change', { bubbles: true })));
  };
  const film = (bytes = 4): File => new File([new Uint8Array(bytes)], 'walk.mp4', { type: 'video/mp4' });

  it('is refused until the app allows it', () => {
    show(panel({}));
    add(film());
    expect(must('assistant-panel-composer-refusals').textContent).toBe('walk.mp4 was not added: this box takes pictures only.');
    expect(find('assistant-panel-composer-previews')).toBeNull();
  });

  it('shows a still, plays large before it is sent, and says that the AI cannot watch it', async () => {
    sent.length = 0;
    show(panel({ settings: { allowVideos: true, maxFileBytes: 3, maxVideoBytes: 10 } }));
    expect(must('assistant-panel-composer-attach-input').getAttribute('accept')).toBe('image/*,video/*');
    add(film(11), film());
    expect(must('assistant-panel-composer-refusals').textContent).toContain('walk.mp4 was not added');
    const open = host.querySelector<HTMLElement>('[data-testid^="assistant-panel-composer-previews-"][data-testid$="-open"]')!;
    expect(open.getAttribute('aria-label')).toBe('Open walk.mp4');
    expect(open.querySelector('video')?.getAttribute('src')).toBe('blob:test/walk.mp4#t=0.1');
    expect(must('assistant-panel-composer-video-note').textContent).toBe('The AI cannot watch a video. It only shows in the chat.');
    act(() => open.click());
    expect((must('assistant-panel-composer-previews-view-video') as HTMLVideoElement).controls).toBe(true);
    press('assistant-panel-composer-previews-view-close');
    press('assistant-panel-composer-send');
    await settle();
    expect(sent).toEqual([]);
    expect(find('assistant-panel-composer-previews')).toBeNull();
  });

  it('names both kinds when something else is refused', () => {
    show(panel({ settings: { allowVideos: true } }));
    add(new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(must('assistant-panel-composer-refusals').textContent).toBe('notes.txt was not added: this box takes pictures and videos only.');
  });
});
