import { drumSamples, type DrumSound } from './drum-kit';

const ONE_CHANNEL = 1;
const buffersByContext = new WeakMap<BaseAudioContext, Map<DrumSound, AudioBuffer>>();

export function drumBuffer(context: BaseAudioContext, sound: DrumSound): AudioBuffer {
  let buffers = buffersByContext.get(context);
  if (!buffers) {
    buffers = new Map();
    buffersByContext.set(context, buffers);
  }
  const kept = buffers.get(sound);
  if (kept) return kept;
  const samples = drumSamples(sound, context.sampleRate);
  const buffer = context.createBuffer(ONE_CHANNEL, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  buffers.set(sound, buffer);
  return buffer;
}

export function playDrum(context: BaseAudioContext, sound: DrumSound, atSeconds: number, gain: number): AudioBufferSourceNode {
  const source = context.createBufferSource();
  source.buffer = drumBuffer(context, sound);
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(level).connect(context.destination);
  source.start(Math.max(0, atSeconds));
  return source;
}
