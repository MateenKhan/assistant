import { patchAnimate } from '../animate/animate-store';
import { INTERIOR_COMPOSER_HOST } from '../animate/composer-host';
import { applyMusic, type ComposerHost, currentMusic, musicEndMs, setComposerHost, useComposer } from '../packages/composer';
import { CloudSongSlot } from './cloud/cloud-slot';
import { toggleComposerPlay } from './play-end';
import { StandaloneTimeline } from './StandaloneTimeline';
import { installStandaloneTimeline } from './timeline-host';

const SAVED_KEY = 'composer-music';
const SAVE_DELAY_MS = 400;
const LEAST_LENGTH_MS = 8000;
const TAIL_MS = 2000;

function savedMusic(): unknown {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function keepMusic(): void {
  const music = currentMusic();
  if (music) localStorage.setItem(SAVED_KEY, JSON.stringify(music));
  else localStorage.removeItem(SAVED_KEY);
}

function fitLength(): void {
  const endMs = musicEndMs(useComposer.getState().tracks);
  patchAnimate({ lengthMs: Math.max(LEAST_LENGTH_MS, endMs + TAIL_MS) });
}

export const STANDALONE_HOST: ComposerHost = {
  ...INTERIOR_COMPOSER_HOST,
  mayKeepMusic: () => true,
  Timeline: StandaloneTimeline,
  musicFiles: true,
  FileRowSlot: CloudSongSlot,
  shareTutorial: () => import('./share-tutorial').then((module) => module.shareTutorial()),
  togglePlay: toggleComposerPlay,
};

export function startStandaloneComposer(): void {
  installStandaloneTimeline();
  setComposerHost(STANDALONE_HOST);
  const saved = savedMusic();
  if (saved) applyMusic(saved);
  fitLength();
  let timer: ReturnType<typeof setTimeout> | undefined;
  useComposer.subscribe(() => {
    fitLength();
    clearTimeout(timer);
    timer = setTimeout(keepMusic, SAVE_DELAY_MS);
  });
  void import('./cloud/song-visit-store').then((visit) => visit.startSongVisit(location.search));
}
