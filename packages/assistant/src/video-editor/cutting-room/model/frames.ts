import { clipAt, cutTimesMs, sourceMsAt, totalDurationMs, type Clip } from './timeline';

export const MS_PER_SECOND = 1000;

export type FrameStep = { readonly frame: number; readonly timeMs: number; readonly clipIndex: number; readonly localMs: number; readonly sourceMs: number | null };

export type FilmStep = { readonly frame: number; readonly timeMs: number; readonly main: FrameStep | null };

export function framesIn(lengthMs: number, fps: number): number {
  return Math.round((lengthMs * fps) / MS_PER_SECOND);
}

export function frameCount(clips: readonly Clip[], fps: number): number {
  return framesIn(totalDurationMs(clips), fps);
}

function mainStep(clips: readonly Clip[], cuts: readonly number[], frame: number, timeMs: number): FrameStep {
  const place = clipAt(cuts, timeMs) ?? { index: clips.length - 1, localMs: timeMs - cuts[clips.length - 1] };
  const clip = clips[place.index];
  const sourceMs = clip.kind === 'take' ? sourceMsAt(clip, place.localMs) : null;
  return { frame, timeMs, clipIndex: place.index, localMs: place.localMs, sourceMs };
}

export function frameSteps(clips: readonly Clip[], fps: number): FrameStep[] {
  const cuts = cutTimesMs(clips);
  const count = frameCount(clips, fps);
  const steps: FrameStep[] = [];
  for (let frame = 0; frame < count; frame += 1) steps.push(mainStep(clips, cuts, frame, (frame * MS_PER_SECOND) / fps));
  return steps;
}

export function filmSteps(clips: readonly Clip[], fps: number, lengthMs: number): FilmStep[] {
  const cuts = cutTimesMs(clips);
  const mainMs = cuts[cuts.length - 1];
  const count = framesIn(lengthMs, fps);
  const steps: FilmStep[] = [];
  for (let frame = 0; frame < count; frame += 1) {
    const timeMs = (frame * MS_PER_SECOND) / fps;
    steps.push({ frame, timeMs, main: timeMs < mainMs ? mainStep(clips, cuts, frame, timeMs) : null });
  }
  return steps;
}
