export const PHONE_MAX_SHORT_SIDE_PX = 600;
export const PHONE_PLAY_AT_ONCE = 4;
export const DESKTOP_PLAY_AT_ONCE = 8;
export const DRIFT_PLAYING_SECONDS = 0.25;
export const DRIFT_PAUSED_SECONDS = 0.02;

export function playAtOnceLimit(screenShortSidePx: number): number {
  return screenShortSidePx <= PHONE_MAX_SHORT_SIDE_PX ? PHONE_PLAY_AT_ONCE : DESKTOP_PLAY_AT_ONCE;
}

export function overPlayLimit(videosAtOnce: number, limit: number): boolean {
  return videosAtOnce > limit;
}

export function driftTolerance(playing: boolean): number {
  return playing ? DRIFT_PLAYING_SECONDS : DRIFT_PAUSED_SECONDS;
}

export function needsSeek(currentSeconds: number, wantedSeconds: number, playing: boolean): boolean {
  return Math.abs(currentSeconds - wantedSeconds) > driftTolerance(playing);
}
