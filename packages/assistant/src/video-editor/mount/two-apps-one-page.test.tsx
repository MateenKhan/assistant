import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { patchAnimate } from '../animate/animate-store';
import { hitPad } from '../packages/composer/composer-engine';
import { composerHost } from '../packages/composer/host-port';
import { timelineHost } from '../packages/timeline/host-port';
import { EDITOR_ROOT_CLASS } from './editor-root';
import { FakeAudioContext, QuietObserver } from './fake-audio';
import { MUSIC_COMPOSER_SETTINGS, mountMusicComposer } from './MusicComposer';
import { mountVideoEditor } from './VideoEditor';

type Mounted = { readonly element: HTMLElement; readonly unmount: () => void };

function mountIn(mount: (element: HTMLElement) => () => void): Mounted {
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

function press(mounted: Mounted): void {
  const root = mounted.element.querySelector(`.${EDITOR_ROOT_CLASS}`) ?? mounted.element;
  act(() => {
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
}

function shown(mounted: Mounted): number {
  return mounted.element.querySelector(`.${EDITOR_ROOT_CLASS}`)?.childElementCount ?? 0;
}

describe('an editor and a composer on one page', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', QuietObserver);
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });

  afterEach(async () => {
    await vi.dynamicImportSettled();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('runs both, and the editor keeps working once the composer unmounts', async () => {
    const editor = mountIn((element) => mountVideoEditor(element));
    const editorTimeline = timelineHost();
    const editorComposer = composerHost();
    const composer = mountIn((element) => mountMusicComposer(element, undefined, MUSIC_COMPOSER_SETTINGS));
    const composerTimeline = timelineHost();
    const composerParts = composerHost();
    expect(composerTimeline).not.toBe(editorTimeline);
    expect(composerParts).not.toBe(editorComposer);
    press(composer);
    act(() => hitPad(0));
    press(editor);
    expect(timelineHost()).toBe(editorTimeline);
    expect(composerHost()).toBe(editorComposer);
    act(() => patchAnimate({ playMs: 500 }));
    press(composer);
    expect(timelineHost()).toBe(composerTimeline);
    expect(composerHost()).toBe(composerParts);
    act(() => patchAnimate({ playMs: 700 }));
    expect(shown(editor)).toBeGreaterThan(0);
    expect(shown(composer)).toBeGreaterThan(0);
    composer.unmount();
    expect(timelineHost()).toBe(editorTimeline);
    expect(composerHost()).toBe(editorComposer);
    act(() => patchAnimate({ playMs: 900 }));
    press(editor);
    expect(shown(editor)).toBeGreaterThan(0);
    editor.unmount();
  });

  it('keeps the composer working once the editor unmounts', () => {
    const editor = mountIn((element) => mountVideoEditor(element));
    const composer = mountIn((element) => mountMusicComposer(element, undefined, MUSIC_COMPOSER_SETTINGS));
    const composerTimeline = timelineHost();
    const composerParts = composerHost();
    press(editor);
    editor.unmount();
    expect(timelineHost()).toBe(composerTimeline);
    expect(composerHost()).toBe(composerParts);
    act(() => hitPad(1));
    press(composer);
    expect(shown(composer)).toBeGreaterThan(0);
    composer.unmount();
  });
});
