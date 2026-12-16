import { needsSeek } from './play-limit';

export const HAVE_METADATA = 1;
export const NO_SEEK = Number.NaN;

export interface SeekQueue {
  pendingS: number;
}

export interface VideoClock {
  readonly seeking: boolean;
  readonly readyState: number;
  readonly currentTime: number;
}

export function newSeekQueue(): SeekQueue {
  return { pendingS: NO_SEEK };
}

function busy(video: VideoClock): boolean {
  return video.seeking || video.readyState < HAVE_METADATA;
}

export function hasPending(queue: SeekQueue): boolean {
  return !Number.isNaN(queue.pendingS);
}

export function queueSeek(queue: SeekQueue, video: VideoClock, wantedS: number, playing: boolean): number {
  if (busy(video)) {
    queue.pendingS = playing ? NO_SEEK : wantedS;
    return NO_SEEK;
  }
  queue.pendingS = NO_SEEK;
  return needsSeek(video.currentTime, wantedS, playing) ? wantedS : NO_SEEK;
}

export function takePending(queue: SeekQueue, video: VideoClock): number {
  if (!hasPending(queue) || busy(video)) return NO_SEEK;
  const wantedS = queue.pendingS;
  queue.pendingS = NO_SEEK;
  return needsSeek(video.currentTime, wantedS, false) ? wantedS : NO_SEEK;
}
