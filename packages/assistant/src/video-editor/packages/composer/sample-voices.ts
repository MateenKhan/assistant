import { sharedAudioContext } from './audio-unlock';
import { type ComposerMusic, MS_PER_SECOND, type PadSample, sampleKey } from './composer-model';
import { composerHost } from './host-port';

export type LoadedSample = PadSample & { readonly buffer: AudioBuffer };

const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
const missing = new Set<string>();
const FADE_S = 0.004;

export async function decodeBlob(blob: Blob): Promise<AudioBuffer> {
  return sharedAudioContext().decodeAudioData(await blob.arrayBuffer());
}

export function forgetSampleLoad(fileId: string): void {
  loading.delete(fileId);
  missing.delete(fileId);
}

export function sampleLoading(music: ComposerMusic, instrument: string, pad: number): boolean {
  const sample = music.samples[sampleKey(instrument, pad)];
  return sample !== undefined && !buffers.has(sample.fileId) && !missing.has(sample.fileId);
}

export function rememberBuffer(fileId: string, buffer: AudioBuffer): void {
  buffers.set(fileId, buffer);
}

export function loadSampleBuffer(fileId: string): Promise<AudioBuffer | null> {
  const kept = buffers.get(fileId);
  if (kept) return Promise.resolve(kept);
  let pending = loading.get(fileId);
  if (!pending) {
    pending = composerHost()
      .files.get(fileId)
      .then(async (blob) => {
        const buffer = blob ? await decodeBlob(blob) : null;
        if (buffer) buffers.set(fileId, buffer);
        else missing.add(fileId);
        return buffer;
      })
      .catch(() => {
        missing.add(fileId);
        return null;
      });

    loading.set(fileId, pending);
  }
  return pending;
}

export async function loadSamples(samples: Readonly<Record<string, PadSample>>): Promise<void> {
  await Promise.all(Object.values(samples).map((sample) => loadSampleBuffer(sample.fileId)));
}

export function loadAllSamples(music: ComposerMusic): Promise<void> {
  return loadSamples(music.samples);
}

export function sampleOf(music: ComposerMusic, instrument: string, pad: number): LoadedSample | null {
  const sample = music.samples[sampleKey(instrument, pad)];
  if (!sample) return null;
  const buffer = buffers.get(sample.fileId);
  if (!buffer) {
    void loadSampleBuffer(sample.fileId);
    return null;
  }
  return { ...sample, buffer };
}

export function playSample(context: BaseAudioContext, out: AudioNode, sample: LoadedSample, at: number): AudioScheduledSourceNode[] {
  const source = context.createBufferSource();
  source.buffer = sample.buffer;
  const lengthS = Math.max(FADE_S * 2, (sample.endMs - sample.startMs) / MS_PER_SECOND);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(sample.gain, at + FADE_S);
  gain.gain.setValueAtTime(sample.gain, at + lengthS - FADE_S);
  gain.gain.linearRampToValueAtTime(0, at + lengthS);
  source.connect(gain).connect(out);
  source.start(at, sample.startMs / MS_PER_SECOND, lengthS);
  return [source];
}
