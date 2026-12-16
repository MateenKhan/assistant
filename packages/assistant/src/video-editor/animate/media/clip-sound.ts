import type { AudioSignal } from '../legacy/cutting-room/plain/hyperframes/audio-measures';
import { keptRanges, quietStretches } from '../legacy/cutting-room/plain/silences';
import { inMsOf, isPlayable, outMsOf, updateVideoClip, useVideoClips, type VideoClip } from '../video-clips';

const DECODE_RATE = 16_000;
const MS_PER_SECOND = 1000;

async function decodedSound(url: string): Promise<AudioSignal | null> {
  try {
    const context = new OfflineAudioContext(1, 1, DECODE_RATE);
    const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
    return {
      sampleRate: buffer.sampleRate,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index)),
    };
  } catch {
    return null;
  }
}

let nextPartId = 0;

export async function removeClipSilences(clip: VideoClip): Promise<number> {
  if (!isPlayable(clip)) return 0;
  const sound = await decodedSound(clip.url);
  if (!sound) return 0;
  const kept = keptRanges(quietStretches(sound), inMsOf(clip), outMsOf(clip));
  const keptMs = kept.reduce((sum, range) => sum + range.toMs - range.fromMs, 0);
  const removedMs = outMsOf(clip) - inMsOf(clip) - keptMs;
  if (kept.length === 0 || removedMs <= 0) return 0;
  const { clips } = useVideoClips.getState();
  const speed = clip.speed ?? 1;
  let startS = clip.startS;
  const parts = kept.map((range, index) => {
    nextPartId += 1;
    const part: VideoClip = {
      ...clip,
      id: index === 0 ? clip.id : `${clip.id}-kept-${nextPartId}`,
      inMs: range.fromMs,
      outMs: range.toMs,
      startS,
      keyframes: index === 0 ? clip.keyframes : undefined,
    };
    startS += (range.toMs - range.fromMs) / speed / MS_PER_SECOND;
    return part;
  });
  const shiftS = removedMs / speed / MS_PER_SECOND;
  const end = clip.startS + clip.seconds;
  useVideoClips.setState({
    clips: clips.flatMap((each) => {
      if (each.id === clip.id) return parts;
      return each.startS >= end ? [{ ...each, startS: each.startS - shiftS }] : [each];
    }),
  });
  for (const part of parts) updateVideoClip(part.id, (same) => same);
  return removedMs;
}
