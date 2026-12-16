import { IDBFactory } from 'fake-indexeddb';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addMediaBlob } from '../animate/media/add-media';
import { revivedClips } from '../animate/media/clip-history';
import { applyMedia } from '../animate/media/media-file';
import { useAnimateMedia } from '../animate/media/media-store';
import { projectsReady } from '../animate/project/animate-projects';
import { addVideoClip, useVideoClips } from '../animate/video-clips';
import { useTakes } from '../cutting-room/storage/takes';
import { FakeAudioContext, QuietObserver } from './fake-audio';
import { MUSIC_COMPOSER_SETTINGS, mountMusicComposer } from './MusicComposer';
import { mountVideoEditor } from './VideoEditor';

const FACTS = vi.hoisted(() => ({
  durationMs: 2000,
  startMs: 0,
  width: 640,
  height: 360,
  fps: 30,
  thumb: new Blob(['thumb'], { type: 'image/png' }),
  hasAudio: false,
}));

vi.mock('../cutting-room/storage/probe-take', async (original) => ({
  ...(await original<typeof import('../cutting-room/storage/probe-take')>()),
  videoFacts: () => Promise.resolve(FACTS),
  probePhoto: () => Promise.resolve(FACTS),
  elementFacts: () => Promise.resolve(FACTS),
}));

const DATABASES = new IDBFactory();
const alive = new Set<string>();
const order = new Map<string, number>();
let madeCount = 0;

function makeLink(): string {
  madeCount += 1;
  const link = `blob:test/${madeCount}`;
  alive.add(link);
  order.set(link, madeCount);
  return link;
}

function revokeLink(link: string): void {
  alive.delete(link);
}

function readBytes(this: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(this);
  });
}

const mounted = new Set<() => void>();

function mountIn(mount: (element: HTMLElement) => () => void): () => void {
  const element = document.createElement('div');
  document.body.append(element);
  let unmount = (): void => {};
  act(() => {
    unmount = mount(element);
  });
  const letGo = (): void => {
    if (!mounted.delete(letGo)) return;
    act(() => unmount());
    element.remove();
  };
  mounted.add(letGo);
  return letGo;
}

function unmountLeftovers(): void {
  for (const letGo of [...mounted]) {
    try {
      letGo();
    } catch {
      continue;
    }
  }
}

async function settle(): Promise<void> {
  for (let round = 0; round < 5; round += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function editorReady(): Promise<() => void> {
  const unmount = mountIn((element) => mountVideoEditor(element));
  await vi.waitFor(() => expect(projectsReady()).toBe(true));
  await settle();
  return unmount;
}

function video(name: string): Blob {
  return new Blob([name], { type: 'video/webm' });
}

async function keptClip(name: string): Promise<string> {
  addVideoClip(video(name), name, FACTS.durationMs);
  await vi.waitFor(
    () => expect(useVideoClips.getState().clips.map((each) => [each.name, each.takeId ?? null])).toContainEqual([name, expect.any(String)]),
    { timeout: 4000 },
  );
  await settle();
  return useVideoClips.getState().clips.find((each) => each.name === name)?.takeId ?? '';
}

async function makeEveryLink(): Promise<void> {
  const takeId = await keptClip('first');
  applyMedia({ clips: [{ name: 'first', kind: 'video', takeId, startS: 0, seconds: 2, sourceMs: FACTS.durationMs }] });
  await vi.waitFor(() => {
    const [restored] = useVideoClips.getState().clips;
    expect(restored?.id).toMatch(/^video-restored-/);
    expect(alive.has(restored?.url ?? '')).toBe(true);
  });
  await settle();
  await keptClip('second');
  await act(async () => {
    await addMediaBlob(new Blob(['photo'], { type: 'image/png' }), 'photo.png');
  });
  revivedClips([{ id: 'gone', name: 'first', kind: 'video', takeId, startS: 0, seconds: 2 }], []);
  await settle();
  expect(useAnimateMedia.getState().bin.length).toBeGreaterThan(0);
  expect(useTakes.getState().takes.some((take) => take.thumbUrl !== null)).toBe(true);
  expect(useVideoClips.getState().clips.length).toBeGreaterThan(1);
}

describe('unmounting the last editor frees every media link', () => {
  beforeEach(() => {
    alive.clear();
    vi.stubGlobal('ResizeObserver', QuietObserver);
    vi.stubGlobal('AudioContext', FakeAudioContext);
    vi.stubGlobal('indexedDB', DATABASES);
    if (typeof Blob.prototype.arrayBuffer !== 'function') Object.defineProperty(Blob.prototype, 'arrayBuffer', { value: readBytes, configurable: true });
    Object.defineProperty(URL, 'createObjectURL', { value: makeLink, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeLink, configurable: true, writable: true });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    unmountLeftovers();
    await settle();
    await vi.dynamicImportSettled();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('revokes every link the editor made once the last editor unmounts', async () => {
    const unmount = await editorReady();
    await makeEveryLink();
    expect(alive.size).toBeGreaterThan(4);
    unmount();
    expect([...alive]).toEqual([]);
    expect(useAnimateMedia.getState().bin).toEqual([]);
    expect(useTakes.getState().takes).toEqual([]);
    expect(useTakes.getState().loaded).toBe(false);
  });

  it('keeps every link while a composer is still mounted', async () => {
    const editor = await editorReady();
    const composer = mountIn((element) => mountMusicComposer(element, undefined, MUSIC_COMPOSER_SETTINGS));
    await makeEveryLink();
    const held = [...alive];
    editor();
    expect([...alive]).toEqual(held);
    composer();
    expect([...alive]).toEqual([]);
  });

  it('reopens the kept film with fresh links when the editor is mounted again', async () => {
    const first = await editorReady();
    addVideoClip(video('kept clip'), 'kept clip', FACTS.durationMs);
    first();
    expect([...alive]).toEqual([]);
    await vi.waitFor(() => expect(useVideoClips.getState().clips.find((clip) => clip.name === 'kept clip')?.takeId).toBeTruthy());
    await settle();
    const releasedAt = madeCount;
    const second = await editorReady();
    await vi.waitFor(
      () => {
        const { clips } = useVideoClips.getState();
        expect(clips.some((clip) => clip.name === 'kept clip')).toBe(true);
        for (const clip of clips) {
          expect(alive.has(clip.url)).toBe(true);
          expect(order.get(clip.url)).toBeGreaterThan(releasedAt);
        }
      },
      { timeout: 4000 },
    );
    second();
  });
});
