import { useEffect, useSyncExternalStore } from 'react';
import type { Peaks } from '../legacy/cutting-room/waves/peaks';

const PEAKS_PER_SECOND = 50;
const SAMPLES_PER_SLICE = 1 << 17;
const FULL_SCALE = 1;
const ANALYSIS_RATE_HZ = 16_000;

type Entry = { peaks: Peaks | null; started: boolean; readonly listeners: Set<() => void> };

export type PeaksLoader = () => Promise<AudioBuffer | null>;

const entries = new Map<string, Entry>();

function entryOf(key: string): Entry {
  let entry = entries.get(key);
  if (!entry) {
    entry = { peaks: null, started: false, listeners: new Set() };
    entries.set(key, entry);
  }
  return entry;
}

function nextSlice(): Promise<void> {
  return new Promise((resume) => setTimeout(resume, 0));
}

async function slicedPeaks(buffer: AudioBuffer): Promise<Peaks> {
  const samplesPerPeak = buffer.sampleRate / PEAKS_PER_SECOND;
  const values = new Float32Array(Math.ceil(buffer.length / samplesPerPeak));
  for (let channelIndex = 0; channelIndex < buffer.numberOfChannels; channelIndex += 1) {
    const channel = buffer.getChannelData(channelIndex);
    for (let from = 0; from < channel.length; from += SAMPLES_PER_SLICE) {
      const to = Math.min(channel.length, from + SAMPLES_PER_SLICE);
      for (let sample = from; sample < to; sample += 1) {
        const peak = Math.floor(sample / samplesPerPeak);
        const level = Math.min(FULL_SCALE, Math.abs(channel[sample]));
        if (level > values[peak]) values[peak] = level;
      }
      await nextSlice();
    }
  }
  return { perSecond: PEAKS_PER_SECOND, values };
}

export async function decodedBlob(blob: Blob | null): Promise<AudioBuffer | null> {
  if (!blob) return null;
  try {
    const context = new OfflineAudioContext(1, 1, ANALYSIS_RATE_HZ);
    return await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

function requestPeaks(key: string, load: PeaksLoader): void {
  const entry = entryOf(key);
  if (entry.started) return;
  entry.started = true;
  void load()
    .then((buffer) => (buffer ? slicedPeaks(buffer) : null))
    .then((peaks) => {
      entry.peaks = peaks;
      for (const listener of entry.listeners) listener();
    })
    .catch(() => undefined);
}

export function usePeaks(key: string | null, load: PeaksLoader): Peaks | null {
  useEffect(() => {
    if (key) requestPeaks(key, load);
  }, [key]);
  return useSyncExternalStore(
    (listener) => {
      if (!key) return () => undefined;
      const entry = entryOf(key);
      entry.listeners.add(listener);
      return () => entry.listeners.delete(listener);
    },
    () => (key ? (entries.get(key)?.peaks ?? null) : null),
  );
}
