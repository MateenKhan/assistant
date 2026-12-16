import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EditorSongs } from '../cutting-room/host/contract';
import { installEditorHost } from '../cutting-room/host/current';
import { composerHost, useComposer } from '../packages/composer';
import { type SongShelf, standaloneComposerHost, startStandaloneComposer } from './local-host';

function mapShelf(): SongShelf & { readonly writes: string[] } {
  const kept = new Map<string, string>();
  const writes: string[] = [];
  return {
    writes,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void (writes.push(key), kept.set(key, value)),
    removeItem: (key) => void (writes.push(key), kept.delete(key)),
  };
}

const fetches = vi.fn(async () => new Response('{}'));

afterEach(() => {
  vi.unstubAllGlobals();
  fetches.mockClear();
});

describe('standalone composer songs', () => {
  it('without host songs keeps music on the device only and fetches nothing', async () => {
    vi.stubGlobal('fetch', fetches);
    installEditorHost({ name: 'no-songs' });
    const shelf = mapShelf();
    const stop = startStandaloneComposer({ shelf: () => shelf, search: () => '?song=abc', saveDelayMs: 0 });
    expect(composerHost().FileRowSlot ?? null).toBeNull();
    useComposer.setState({ ...useComposer.getState() });
    await new Promise((resolve) => setTimeout(resolve, 10));
    stop();
    expect(shelf.writes).toEqual(['airtajal-ve:composer-music']);
    expect(fetches).not.toHaveBeenCalled();
  });

  it('keeps the old music key exactly with an empty key prefix', async () => {
    installEditorHost({ name: 'old-keys', storage: { keyPrefix: '' } });
    const shelf = mapShelf();
    const stop = startStandaloneComposer({ shelf: () => shelf, search: () => '', saveDelayMs: 0 });
    useComposer.setState({ ...useComposer.getState() });
    await new Promise((resolve) => setTimeout(resolve, 10));
    stop();
    expect(shelf.writes).toEqual(['composer-music']);
  });

  it('with host songs shows the host song buttons and listens to the page address', async () => {
    const Buttons = () => null;
    const songs: EditorSongs = {
      save: vi.fn(async () => 'song-1'),
      list: vi.fn(async () => []),
      share: vi.fn(async () => null),
      listen: vi.fn(async () => null),
      Buttons,
    };
    installEditorHost({ name: 'songs', songs });
    expect(standaloneComposerHost(songs).FileRowSlot).toBe(Buttons);
    const stop = startStandaloneComposer({ shelf: mapShelf, search: () => '?song=abc' });
    await Promise.resolve();
    stop();
    expect(songs.listen).toHaveBeenCalledWith('?song=abc');
    expect(standaloneComposerHost(null).FileRowSlot).toBeNull();
  });
});
