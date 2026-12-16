import { type ComposerMusic, type ComposerTrack, filmHitsInWindow, longestHoldMs, MS_PER_SECOND, musicEndMs } from './composer-model';
import { useComposer } from './composer-store';
import { soundOfPad } from './favourites';
import { mixGraph, playPad, readyForSound } from './mix-graph';
import { noteFadeCurve, pieceFades } from './piece-fades';
import { loadAllSamples } from './sample-voices';

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const TAIL_MS = 2000;
const BYTES_PER_SAMPLE = 2;
const WAV_HEADER_BYTES = 44;
const PCM_FORMAT = 1;
const BITS_PER_SAMPLE = 16;
const INT16_MAX = 0x7fff;

function secondsOf(ms: number): number {
  return ms / MS_PER_SECOND;
}

export async function renderMusic(music: ComposerMusic): Promise<AudioBuffer | null> {
  const endMs = musicEndMs(music.tracks);
  if (endMs <= 0) return null;
  await loadAllSamples(music);
  const tailMs = TAIL_MS + longestHoldMs(music.tracks);
  const offline = new OfflineAudioContext(CHANNELS, Math.ceil(((endMs + tailMs) / MS_PER_SECOND) * SAMPLE_RATE), SAMPLE_RATE);
  const graph = mixGraph(offline, offline.destination);
  await readyForSound(offline, music.tracks);
  graph.setLevels(music.tracks);
  for (const track of music.tracks) {
    const fades = pieceFades(track);
    for (const hit of filmHitsInWindow(track, 0, endMs)) {
      const sound = soundOfPad(track, hit.pad, music.customs, hit.chord === true);
      if (!sound) continue;
      const holdS = hit.holdMs === undefined ? undefined : hit.holdMs / MS_PER_SECOND;
      const fade = noteFadeCurve(fades, hit.ms, secondsOf);
      const at = secondsOf(hit.ms);
      playPad(
        offline,
        graph.bus(track.id),
        music,
        sound.instrument,
        sound.pad,
        sound.octave,
        at,
        sound.type,
        holdS,
        fade,
        sound,
        hit.bend,
        1,
        hit.level,
      );
    }
  }

  return offline.startRendering();
}

function writeText(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
}

export function wavBlob(buffer: AudioBuffer): Blob {
  const frames = buffer.length;
  const channels = buffer.numberOfChannels;
  const dataBytes = frames * channels * BYTES_PER_SAMPLE;
  const bytes = new ArrayBuffer(WAV_HEADER_BYTES + dataBytes);
  const view = new DataView(bytes);
  writeText(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeText(view, 8, 'WAVE');
  writeText(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, PCM_FORMAT, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * BYTES_PER_SAMPLE, true);
  view.setUint16(32, channels * BYTES_PER_SAMPLE, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeText(view, 36, 'data');
  view.setUint32(40, dataBytes, true);
  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = WAV_HEADER_BYTES;
  for (let frame = 0; frame < frames; frame += 1)
    for (let channel = 0; channel < channels; channel += 1) {
      const value = Math.max(-1, Math.min(1, data[channel][frame]));
      view.setInt16(offset, Math.round(value * INT16_MAX), true);
      offset += BYTES_PER_SAMPLE;
    }
  return new Blob([bytes], { type: 'audio/wav' });
}

export async function musicWav(): Promise<Blob | null> {
  const buffer = await renderMusic(useComposer.getState());
  return buffer ? wavBlob(buffer) : null;
}

export async function renderTrackDry(music: ComposerMusic, track: ComposerTrack): Promise<AudioBuffer | null> {
  const dry: ComposerTrack = {
    ...track,
    id: `${track.id}-dry`,
    equaliser: undefined,
    muted: false,
    solo: false,
  };
  return renderMusic({ ...music, tracks: [dry] });
}
