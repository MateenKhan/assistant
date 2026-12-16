import type { VoiceDevices } from './voice-devices';

const FFT_SIZE = 512;
const MIDDLE = 128;

export type MicLevels = {
  open: () => Promise<boolean>;
  peak: () => number;
  release: () => void;
};

export function createMicLevels(devices: Pick<VoiceDevices, 'getUserMedia' | 'audioContext'>): MicLevels {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let samples: Uint8Array<ArrayBuffer> | null = null;
  let released = false;

  const stopTracks = (target: MediaStream): void => {
    for (const track of target.getTracks()) track.stop();
  };

  const release = (): void => {
    released = true;
    if (stream) stopTracks(stream);
    stream = null;
    if (context && context.state !== 'closed') context.close().catch(() => undefined);
    context = null;
    analyser = null;
    samples = null;
  };

  const open = async (): Promise<boolean> => {
    if (!devices.getUserMedia || !devices.audioContext || released) return false;
    try {
      const got = await devices.getUserMedia({ audio: true });
      if (released) {
        stopTracks(got);
        return false;
      }
      stream = got;
      context = new devices.audioContext();
      const source = context.createMediaStreamSource(got);
      analyser = context.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      source.connect(analyser);
      samples = new Uint8Array(analyser.fftSize);
      if (context.state === 'suspended') context.resume().catch(() => undefined);
      return true;
    } catch {
      release();
      return false;
    }
  };

  const peak = (): number => {
    if (!analyser || !samples) return 0;
    analyser.getByteTimeDomainData(samples);
    let most = 0;
    for (let index = 0; index < samples.length; index += 1) {
      const distance = Math.abs((samples[index] ?? MIDDLE) - MIDDLE);
      if (distance > most) most = distance;
    }
    return most / MIDDLE;
  };

  return { open, peak, release };
}
