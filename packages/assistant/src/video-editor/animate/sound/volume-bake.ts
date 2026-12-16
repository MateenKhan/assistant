import { loadComposerRender } from '../../packages/composer';
import { type AudioClip, audioClip, type Clip, cutTimesMs } from '../legacy/cutting-room/model/timeline';
import { keptStore } from '../legacy/cutting-room/storage/take-store';
import type { Take } from '../legacy/cutting-room/storage/takes';
import { useSoundSettings } from './sound-settings';
import { isFlatLine, lineGainAt, type VolumeLine } from './volume-line';

const MS_PER_SECOND = 1000;
const DECODE_RATE = 44_100;

export function shapedByLine(buffer: AudioBuffer, offsetMs: number, line: VolumeLine | undefined): AudioBuffer {
  if (isFlatLine(line)) return buffer;
  const out = new AudioBuffer({ length: buffer.length, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const from = buffer.getChannelData(channel);
    const to = out.getChannelData(channel);
    for (let sample = 0; sample < from.length; sample += 1) {
      const localMs = (sample / buffer.sampleRate) * MS_PER_SECOND - offsetMs;
      to[sample] = from[sample] * lineGainAt(line, localMs);
    }
  }
  return out;
}

async function bakedClip(clip: AudioClip, line: VolumeLine): Promise<AudioClip> {
  const store = await keptStore();
  const file = await store.file(clip.fileId);
  if (!file) return clip;
  const context = new OfflineAudioContext(1, 1, DECODE_RATE);
  const buffer = await context.decodeAudioData(await file.blob.arrayBuffer());
  const { wavBlob } = await loadComposerRender();
  const id = `${clip.fileId}-line-${clip.id}-${Date.now().toString(36)}`;
  await store.putFile({ id, name: `${clip.name} (volume line)`, blob: wavBlob(shapedByLine(buffer, clip.inMs, line)) });
  return { ...clip, fileId: id };
}

export async function withVolumeLines(clips: readonly AudioClip[]): Promise<AudioClip[]> {
  const lines = useSoundSettings.getState().lines ?? {};
  return Promise.all(clips.map((clip) => (clip.beatmaker || isFlatLine(lines[clip.id]) ? clip : bakedClip(clip, lines[clip.id]))));
}

export type VideoLineSound = { readonly clips: Clip[]; readonly audio: AudioClip[] };

async function videoSound(clip: Clip, take: Take, startMs: number, line: VolumeLine): Promise<AudioClip | null> {
  if (clip.kind !== 'take' || clip.speed !== 1 || clip.reversed) return null;
  const context = new OfflineAudioContext(1, 1, DECODE_RATE);
  const buffer = await context.decodeAudioData(await take.blob.arrayBuffer()).catch(() => null);
  if (!buffer) return null;
  const { wavBlob } = await loadComposerRender();
  const id = `video-line-${clip.id}-${Date.now().toString(36)}`;
  await (await keptStore()).putFile({ id, name: `${take.name} sound`, blob: wavBlob(shapedByLine(buffer, clip.inMs, line)) });
  const sound = audioClip(`${id}-clip`, id, take.name, Math.round(buffer.duration * MS_PER_SECOND), startMs);
  return { ...sound, inMs: clip.inMs, outMs: clip.outMs, volume: clip.volume };
}

export async function withVideoLines(
  lineIds: readonly string[],
  clips: readonly Clip[],
  takeById: ReadonlyMap<string, Take>,
): Promise<VideoLineSound> {
  const lines = useSoundSettings.getState().lines ?? {};
  const starts = cutTimesMs(clips);
  const out: Clip[] = [];
  const audio: AudioClip[] = [];
  for (let index = 0; index < clips.length; index += 1) {
    const clip = clips[index];
    const line = lines[lineIds[index]];
    const take = clip.kind === 'take' ? takeById.get(clip.takeId) : undefined;
    const sound = take && !isFlatLine(line) ? await videoSound(clip, take, starts[index], line) : null;
    out.push(sound && clip.kind === 'take' ? { ...clip, volume: 0 } : clip);
    if (sound) audio.push(sound);
  }
  return { clips: out, audio };
}
