import { ANALYSIS_RATE_HZ, beatInputSteps, rhythmSteps, type BeatInput, type Rhythm } from '../beats/hyperframes/rhythm';
import { sliced } from '../beats/hyperframes/steps';
import type { SoundSource } from '../lanes/window-math';
import { peaksOf, type Peaks } from './peaks';
import { soundBlob, soundKey } from './wave-sources';

const WAVE_PEAKS_PER_SECOND = 50;
const ONE_CHANNEL = 1;
const ONE_FRAME = 1;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const MOST_WAVE_MEGABYTES = 200;
const NO_DELAY_MS = 0;

type Entry = { peaks: Peaks | null; input: BeatInput | null; rhythm: Rhythm | null; beatsWanted: boolean; started: boolean; readonly listeners: Set<() => void> };

const entries = new Map<string, Entry>();
let queue: Promise<void> = Promise.resolve();

function entryOf(key: string): Entry {
  let entry = entries.get(key);
  if (!entry) {
    entry = { peaks: null, input: null, rhythm: null, beatsWanted: false, started: false, listeners: new Set() };
    entries.set(key, entry);
  }
  return entry;
}

function pause(): Promise<void> {
  return new Promise((resume) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resume());
    else setTimeout(resume, NO_DELAY_MS);
  });
}

async function decodedChannels(blob: Blob): Promise<AudioBuffer | null> {
  if (blob.size > MOST_WAVE_MEGABYTES * BYTES_PER_MEGABYTE) return null;
  try {
    const context = new OfflineAudioContext(ONE_CHANNEL, ONE_FRAME, ANALYSIS_RATE_HZ);
    return await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

function tell(entry: Entry): void {
  for (const listener of entry.listeners) listener();
}

async function findBeats(entry: Entry): Promise<void> {
  if (entry.rhythm || !entry.input) return;
  entry.rhythm = await sliced(rhythmSteps(entry.input), pause);
  tell(entry);
}

async function load(source: SoundSource, entry: Entry): Promise<void> {
  const blob = await soundBlob(source).catch(() => null);
  if (!blob) {
    entry.started = false;
    return;
  }
  const buffer = await decodedChannels(blob);
  if (!buffer) {
    tell(entry);
    return;
  }
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  entry.peaks = peaksOf(channels, buffer.sampleRate, WAVE_PEAKS_PER_SECOND);
  tell(entry);
  entry.input = await sliced(beatInputSteps({ sampleRate: buffer.sampleRate, channels }), pause);
  if (entry.beatsWanted) await findBeats(entry);
}

export function requestWave(source: SoundSource): void {
  const entry = entryOf(soundKey(source));
  if (entry.started) return;
  entry.started = true;
  queue = queue.then(() => load(source, entry));
}

export function requestBeats(source: SoundSource): void {
  const entry = entryOf(soundKey(source));
  requestWave(source);
  if (entry.beatsWanted) return;
  entry.beatsWanted = true;
  queue = queue.then(() => findBeats(entry));
}

export function subscribeWave(key: string, listener: () => void): () => void {
  const { listeners } = entryOf(key);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function wavePeaks(key: string): Peaks | null {
  return entries.get(key)?.peaks ?? null;
}

export function waveBeats(key: string): readonly number[] | null {
  return entries.get(key)?.rhythm?.beatsMs ?? null;
}

export function waveRhythm(key: string): Rhythm | null {
  return entries.get(key)?.rhythm ?? null;
}

export async function rhythmWhenFound(source: SoundSource): Promise<Rhythm | null> {
  requestBeats(source);
  await queue;
  return waveRhythm(soundKey(source));
}
