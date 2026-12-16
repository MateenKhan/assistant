import { patchAnimate } from '../animate/animate-store';
import { INTERIOR_COMPOSER_HOST } from '../animate/composer-host';
import type { EditorSongs } from '../cutting-room/host/contract';
import { installedHost } from '../cutting-room/host/current';
import { keyOf } from '../cutting-room/storage/storage-keys';
import { applyMusic, type ComposerHost, currentMusic, musicEndMs, setComposerHost, useComposer } from '../packages/composer';
import { toggleComposerPlay } from './play-end';
import { StandaloneTimeline } from './StandaloneTimeline';
import { installStandaloneTimeline } from './timeline-host';

export type SongShelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type SongKeeping = {
  readonly songs: () => EditorSongs | null;
  readonly shelf: () => SongShelf;
  readonly search: () => string;
  readonly savedKey: string;
  readonly saveDelayMs: number;
};

export const SONG_KEEPING: SongKeeping = {
  songs: () => installedHost()?.songs ?? null,
  shelf: () => localStorage,
  search: () => location.search,
  savedKey: 'composer-music',
  saveDelayMs: 400,
};

const LEAST_LENGTH_MS = 8000;
const TAIL_MS = 2000;

function savedMusic(shelf: SongShelf, key: string): unknown {
  try {
    return JSON.parse(shelf.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function keepMusic(shelf: SongShelf, key: string): void {
  const music = currentMusic();
  if (music) shelf.setItem(key, JSON.stringify(music));
  else shelf.removeItem(key);
}

function fitLength(): void {
  const endMs = musicEndMs(useComposer.getState().tracks);
  patchAnimate({ lengthMs: Math.max(LEAST_LENGTH_MS, endMs + TAIL_MS) });
}

export function standaloneComposerHost(songs: EditorSongs | null): ComposerHost {
  return {
    ...INTERIOR_COMPOSER_HOST,
    mayKeepMusic: () => true,
    Timeline: StandaloneTimeline,
    musicFiles: true,
    FileRowSlot: songs?.Buttons ?? null,
    shareTutorial: () => import('./share-tutorial').then((module) => module.shareTutorial()),
    togglePlay: toggleComposerPlay,
  };
}

async function listenTo(songs: EditorSongs, search: string): Promise<void> {
  const music = await songs.listen(search).catch(() => null);
  if (music) applyMusic(music);
}

export function startStandaloneComposer(settings: Partial<SongKeeping> = {}): () => void {
  const chosen = { ...SONG_KEEPING, ...settings };
  const songs = chosen.songs();
  const shelf = chosen.shelf();
  installStandaloneTimeline();
  setComposerHost(standaloneComposerHost(songs));
  const key = keyOf(chosen.savedKey);
  const saved = savedMusic(shelf, key);
  if (saved) applyMusic(saved);
  fitLength();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = useComposer.subscribe(() => {
    fitLength();
    clearTimeout(timer);
    timer = setTimeout(() => keepMusic(shelf, key), chosen.saveDelayMs);
  });
  if (songs) void listenTo(songs, chosen.search());
  return () => {
    clearTimeout(timer);
    stop();
  };
}
