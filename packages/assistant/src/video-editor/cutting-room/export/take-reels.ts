import { MS_PER_SECOND } from '../model/frames';
import { UnsupportedHere, type FilmJob } from './film-job';
import type { FramePlan } from './frame-plan';

type Media = typeof import('./media-kit');
type Picture = OffscreenCanvas | HTMLCanvasElement;

const POOL_SIZE = 2;

type Reel = { readonly takeId: string; readonly fit: 'contain' | 'cover'; readonly times: number[]; used: number; frames: AsyncIterator<{ canvas: Picture } | null> | null; input: { dispose: () => void } | null };

export type TakeReels = { readonly next: (pieceKey: string) => Promise<Picture | null>; readonly endFrame: () => void; readonly dispose: () => void };

function reelsOf(plans: readonly FramePlan[], job: FilmJob): Map<string, Reel> {
  const reels = new Map<string, Reel>();
  for (const plan of plans) {
    for (const step of plan.steps) {
      if (step.kind !== 'picture' || step.source.kind !== 'take') continue;
      let reel = reels.get(step.pieceKey);
      if (!reel) {
        reel = { takeId: step.source.takeId, fit: step.fit === 'fill' ? 'cover' : 'contain', times: [], used: 0, frames: null, input: null };
        reels.set(step.pieceKey, reel);
      }
      reel.times.push(((job.takes[step.source.takeId]?.startMs ?? 0) + step.source.sourceMs) / MS_PER_SECOND);
    }
  }
  return reels;
}

async function open(media: Media, job: FilmJob, reel: Reel): Promise<AsyncIterator<{ canvas: Picture } | null>> {
  const take = job.takes[reel.takeId];
  if (!take) throw new Error('A take in the film is missing from storage.');
  const input = new media.Input({ source: new media.BlobSource(take.blob), formats: media.TAKE_FORMATS });
  reel.input = input;
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('A take in the film holds no video.');
  if (!(await track.canDecode())) throw new UnsupportedHere('This browser cannot read back one of the takes.');
  const sink = new media.CanvasSink(track, { width: job.width, height: job.height, fit: reel.fit, poolSize: POOL_SIZE });
  return sink.canvasesAtTimestamps(reel.times)[Symbol.asyncIterator]() as AsyncIterator<{ canvas: Picture } | null>;
}

function close(reel: Reel): void {
  reel.input?.dispose();
  reel.input = null;
}

export function takeReels(media: Media, job: FilmJob, plans: readonly FramePlan[]): TakeReels {
  const reels = reelsOf(plans, job);
  const finished: Reel[] = [];
  return {
    next: async (pieceKey) => {
      const reel = reels.get(pieceKey);
      if (!reel) return null;
      reel.frames ??= await open(media, job, reel);
      const result = await reel.frames.next();
      reel.used += 1;
      if (reel.used === reel.times.length) finished.push(reel);
      return result.done || !result.value ? null : result.value.canvas;
    },
    endFrame: () => {
      for (const reel of finished.splice(0)) close(reel);
    },
    dispose: () => {
      for (const reel of reels.values()) close(reel);
    },
  };
}
