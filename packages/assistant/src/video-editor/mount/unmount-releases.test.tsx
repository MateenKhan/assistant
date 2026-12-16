import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contextNow } from '../cutting-room/drums/live-drums';
import { listenTo, routeSound } from '../cutting-room/playback/sound-route';
import { createVideoElement } from '../cutting-room/stage/video-element';
import { sharedAudioContext } from '../packages/composer/audio-unlock';
import { audioReady, toggleJam } from '../packages/composer/composer-engine';
import { layerTarget } from './editor-root';
import { MUSIC_COMPOSER_SETTINGS, mountMusicComposer } from './MusicComposer';
import { pageHolders } from './page-lifetime';
import { mountVideoEditor } from './VideoEditor';

class QuietObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

function fakeNode(): unknown {
  const stored = new Map<PropertyKey, unknown>();
  const proxy: unknown = new Proxy(function node() {}, {
    get: (_target, key) => {
      if (key === 'then') return undefined;
      if (key === 'value' && !stored.has(key)) return 0;
      if (!stored.has(key)) stored.set(key, fakeNode());
      return stored.get(key);
    },
    set: (_target, key, value) => {
      stored.set(key, value);
      return true;
    },
    apply: () => fakeNode(),
  });
  return proxy;
}

const contexts: FakeAudioContext[] = [];

class FakeAudioContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 48000;
  destination = fakeNode();
  constructor() {
    contexts.push(this);
    return new Proxy(this, {
      get: (target, key) => (key in target ? Reflect.get(target, key) : fakeNode()),
    });
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }
}

const intervals = new Set<unknown>();
const realSetInterval = globalThis.setInterval;
const realClearInterval = globalThis.clearInterval;
const documentListeners = new Set<EventListenerOrEventListenerObject>();
const realAdd = document.addEventListener.bind(document);
const realRemove = document.removeEventListener.bind(document);

function openContexts(): number {
  return contexts.filter((context) => context.state !== 'closed').length;
}

function startEverything(): void {
  sharedAudioContext();
  contextNow();
  audioReady();
  toggleJam();
  listenTo('heard');
  routeSound('heard', document.createElement('audio'), undefined);
  createVideoElement('blob:clip', 'clip');
}

async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

function mountIn(mount: (element: HTMLElement) => () => void): { readonly element: HTMLElement; readonly unmount: () => void } {
  const element = document.createElement('div');
  document.body.append(element);
  let unmount = (): void => {};
  act(() => {
    unmount = mount(element);
  });
  return {
    element,
    unmount: () => {
      act(() => unmount());
      element.remove();
    },
  };
}

describe('unmounting the editor leaves nothing running', () => {
  beforeEach(() => {
    contexts.length = 0;
    intervals.clear();
    documentListeners.clear();
    vi.stubGlobal('ResizeObserver', QuietObserver);
    vi.stubGlobal('AudioContext', FakeAudioContext);
    vi.stubGlobal('setInterval', (handler: () => void, ms?: number) => {
      const id = realSetInterval(handler, ms);
      intervals.add(id);
      return id;
    });
    vi.stubGlobal('clearInterval', (id: ReturnType<typeof setInterval>) => {
      intervals.delete(id);
      realClearInterval(id);
    });
    vi.spyOn(document, 'addEventListener').mockImplementation((type, listener, options) => {
      if (type === 'pointerdown' && listener) documentListeners.add(listener);
      realAdd(type, listener, options);
    });
    vi.spyOn(document, 'removeEventListener').mockImplementation((type, listener, options) => {
      if (type === 'pointerdown' && listener) documentListeners.delete(listener);
      realRemove(type, listener, options);
    });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.reject(new DOMException('needs a tap', 'NotAllowedError')));
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('closes every audio context, clears the clock and drops the tap wait once the editor unmounts', async () => {
    const editor = mountIn((element) => mountVideoEditor(element));
    const before = documentListeners.size;
    startEverything();
    await settle();
    expect(contexts.length).toBe(3);
    expect(openContexts()).toBe(3);
    expect(intervals.size).toBe(1);
    expect(documentListeners.size).toBeGreaterThan(before);
    editor.unmount();
    expect(pageHolders()).toBe(0);
    expect(openContexts()).toBe(0);
    expect(intervals.size).toBe(0);
    expect(documentListeners.size).toBe(0);
  });

  it('starts fresh audio when the editor is mounted again', async () => {
    const first = mountIn((element) => mountVideoEditor(element));
    startEverything();
    await settle();
    first.unmount();
    const second = mountIn((element) => mountVideoEditor(element));
    const audio = sharedAudioContext();
    expect(audio.state).toBe('running');
    expect(contexts.length).toBeGreaterThan(3);
    expect(contexts.at(-1)?.state).toBe('running');
    expect(contextNow()?.state).toBe('running');
    second.unmount();
    expect(openContexts()).toBe(0);
  });

  it('releases the composer page resources when the composer unmounts', async () => {
    const composer = mountIn((element) => mountMusicComposer(element, undefined, MUSIC_COMPOSER_SETTINGS));
    startEverything();
    await settle();
    expect(openContexts()).toBe(3);
    composer.unmount();
    expect(pageHolders()).toBe(0);
    expect(openContexts()).toBe(0);
    expect(intervals.size).toBe(0);
  });

  it('keeps the other editor running when one of two unmounts', async () => {
    const editor = mountIn((element) => mountVideoEditor(element));
    const second = mountIn((element) => mountVideoEditor(element));
    startEverything();
    await settle();
    expect(layerTarget().parentElement).toBe(second.element);
    editor.unmount();
    expect(pageHolders()).toBe(1);
    expect(openContexts()).toBe(3);
    expect(intervals.size).toBe(1);
    expect(layerTarget().parentElement).toBe(second.element);
    second.unmount();
    expect(pageHolders()).toBe(0);
    expect(openContexts()).toBe(0);
    expect(intervals.size).toBe(0);
  });

  it('keeps the second editor layers in the second editor when the first unmounts', () => {
    const editor = mountIn((element) => mountVideoEditor(element));
    const second = mountIn((element) => mountVideoEditor(element));
    editor.unmount();
    expect(layerTarget()).not.toBe(document.body);
    expect(second.element.contains(layerTarget())).toBe(true);
    second.unmount();
    expect(layerTarget()).toBe(document.body);
  });
});
