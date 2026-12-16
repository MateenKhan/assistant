import type { AudioClip } from '../legacy/cutting-room/model/timeline';
import { keptRanges, quietStretches, type SourceRange } from '../legacy/cutting-room/plain/silences';
import { keptStore } from '../legacy/cutting-room/storage/take-store';

const DECODE_RATE = 16_000;

async function decodedSound(fileId: string): Promise<Parameters<typeof quietStretches>[0] | null> {
  try {
    const file = await (await keptStore()).file(fileId);
    if (!file) return null;
    const context = new OfflineAudioContext(1, 1, DECODE_RATE);
    const buffer = await context.decodeAudioData(await file.blob.arrayBuffer());
    return {
      sampleRate: buffer.sampleRate,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index)),
    };
  } catch {
    return null;
  }
}

export function clipWithout(clip: AudioClip, kept: readonly SourceRange[], newId: (index: number) => string): AudioClip[] {
  let startMs = clip.startMs;
  return kept.map((range, index) => {
    const part: AudioClip = {
      ...clip,
      id: index === 0 ? clip.id : newId(index),
      inMs: range.fromMs,
      outMs: range.toMs,
      startMs,
      fadeInMs: index === 0 ? clip.fadeInMs : 0,
      fadeOutMs: index === kept.length - 1 ? clip.fadeOutMs : 0,
    };
    startMs += range.toMs - range.fromMs;
    return part;
  });
}

export async function quietRangesKept(clip: AudioClip): Promise<SourceRange[] | null> {
  const sound = await decodedSound(clip.fileId);
  if (!sound) return null;
  return keptRanges(quietStretches(sound), clip.inMs, clip.outMs);
}
