import { needsSeek } from './play-limit';
import { newSeekQueue, queueSeek, takePending, hasPending, type SeekQueue } from './seek-queue';

export interface VideoDrive {
  wantedSeconds: number;
  playing: boolean;
  speed: number;
}

type VideoState = { readonly queue: SeekQueue; primed: boolean; priming: boolean; wantsPlay: boolean; lastWantedS: number };

const REFUSED_WITHOUT_GESTURE = 'NotAllowedError';
const states = new WeakMap<HTMLVideoElement, VideoState>();
const awaitingGesture = new Set<HTMLVideoElement>();
let gestureHooked = false;

function seekIfWanted(video: HTMLVideoElement, seconds: number): void {
  if (!Number.isNaN(seconds)) video.currentTime = seconds;
}

function stateOf(video: HTMLVideoElement): VideoState {
  const known = states.get(video);
  if (known) return known;
  const made: VideoState = { queue: newSeekQueue(), primed: false, priming: false, wantsPlay: false, lastWantedS: 0 };
  states.set(video, made);
  const applyPending = (): void => seekIfWanted(video, takePending(made.queue, video));
  video.addEventListener('seeked', applyPending);
  video.addEventListener('loadedmetadata', applyPending);
  return made;
}

function primeAwaiting(): void {
  gestureHooked = false;
  const waiting = [...awaitingGesture];
  awaitingGesture.clear();
  for (const video of waiting) primeVideo(video);
}

function awaitGesture(video: HTMLVideoElement): void {
  awaitingGesture.add(video);
  if (gestureHooked || typeof document === 'undefined') return;
  gestureHooked = true;
  document.addEventListener('pointerdown', primeAwaiting, { capture: true, once: true });
}

export function releaseGestureWait(): void {
  awaitingGesture.clear();
  if (!gestureHooked) return;
  gestureHooked = false;
  document.removeEventListener('pointerdown', primeAwaiting, { capture: true });
}

function settleAfterPrime(video: HTMLVideoElement, state: VideoState): void {
  state.priming = false;
  if (state.wantsPlay) return;
  video.pause();
  seekIfWanted(video, queueSeek(state.queue, video, state.lastWantedS, false));
}

export function primeVideo(video: HTMLVideoElement): void {
  const state = stateOf(video);
  if (state.primed || !video.paused) return;
  state.primed = true;
  state.priming = true;
  video.play().then(
    () => settleAfterPrime(video, state),
    (error: unknown) => {
      state.priming = false;
      if (error instanceof DOMException && error.name === REFUSED_WITHOUT_GESTURE) {
        state.primed = false;
        awaitGesture(video);
      }
    },
  );
}

export function createVideoElement(src: string, className: string): HTMLVideoElement {
  const video = document.createElement('video');
  video.className = className;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = src;
  primeVideo(video);
  return video;
}

function seekTowards(video: HTMLVideoElement, state: VideoState, wantedS: number, playing: boolean): void {
  state.lastWantedS = wantedS;
  seekIfWanted(video, queueSeek(state.queue, video, wantedS, playing));
}

function scrubBackwards(video: HTMLVideoElement, state: VideoState, drive: VideoDrive): boolean {
  state.wantsPlay = false;
  if (!video.paused && !state.priming) video.pause();
  seekTowards(video, state, Math.max(0, drive.wantedSeconds), false);
  return !drive.playing && !video.seeking && !hasPending(state.queue);
}

export function releaseVideoElement(video: HTMLVideoElement): void {
  awaitingGesture.delete(video);
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
}

export function driveVideoElement(video: HTMLVideoElement, drive: VideoDrive, onRefused: () => void): boolean {
  const state = stateOf(video);
  if (drive.speed < 0) return scrubBackwards(video, state, drive);
  if (video.playbackRate !== drive.speed) video.playbackRate = drive.speed;
  seekTowards(video, state, drive.wantedSeconds, drive.playing);
  state.wantsPlay = drive.playing;
  if (drive.playing) {
    if (video.paused) video.play().catch(onRefused);
    return false;
  }
  if (state.priming) return false;
  if (!video.paused) video.pause();
  return !video.seeking && !hasPending(state.queue) && !needsSeek(video.currentTime, drive.wantedSeconds, false);
}
