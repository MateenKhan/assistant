const MS_PER_SECOND = 1000;
const FULL_SCALE = 1;
const BAR_GAP_SHARE = 0.2;
const HEIGHT_DIGITS = 3;

export type Peaks = { readonly perSecond: number; readonly values: Float32Array };

export type WaveDrawing = { readonly count: number; readonly loudest: number; readonly path: string };

export const NO_DRAWING: WaveDrawing = { count: 0, loudest: 0, path: '' };

export function peaksOf(channels: readonly Float32Array[], sampleRate: number, perSecond: number): Peaks {
  const length = channels.reduce((longest, channel) => Math.max(longest, channel.length), 0);
  const samplesPerPeak = sampleRate / perSecond;
  const values = new Float32Array(samplesPerPeak > 0 ? Math.ceil(length / samplesPerPeak) : 0);
  for (const channel of channels) {
    for (let sample = 0; sample < channel.length; sample += 1) {
      const peak = Math.floor(sample / samplesPerPeak);
      const level = Math.min(FULL_SCALE, Math.abs(channel[sample]));
      if (level > values[peak]) values[peak] = level;
    }
  }
  return { perSecond, values };
}

export function barsOf(peaks: Peaks, fromMs: number, toMs: number, wantedBars: number): Float32Array {
  const { perSecond, values } = peaks;
  const first = Math.max(0, Math.min(values.length, Math.floor((fromMs / MS_PER_SECOND) * perSecond)));
  const last = Math.max(first, Math.min(values.length, Math.ceil((toMs / MS_PER_SECOND) * perSecond)));
  const available = last - first;
  const count = Math.max(0, Math.min(Math.floor(wantedBars), available));
  const bars = new Float32Array(count);
  for (let bar = 0; bar < count; bar += 1) {
    const from = first + Math.floor((bar * available) / count);
    const to = first + Math.floor(((bar + 1) * available) / count);
    let loudest = 0;
    for (let peak = from; peak < to; peak += 1) if (values[peak] > loudest) loudest = values[peak];
    bars[bar] = loudest;
  }
  return bars;
}

export function loudestOf(bars: Float32Array): number {
  let loudest = 0;
  for (const bar of bars) if (bar > loudest) loudest = bar;
  return loudest;
}

export function wavePath(bars: Float32Array): string {
  const parts: string[] = [];
  bars.forEach((height, bar) => {
    const top = (FULL_SCALE - height).toFixed(HEIGHT_DIGITS);
    parts.push(`M${bar + BAR_GAP_SHARE} ${FULL_SCALE}V${top}H${bar + FULL_SCALE - BAR_GAP_SHARE}V${FULL_SCALE}Z`);
  });
  return parts.join('');
}

export function waveDrawing(peaks: Peaks, fromMs: number, toMs: number, wantedBars: number): WaveDrawing {
  const bars = barsOf(peaks, fromMs, toMs, wantedBars);
  return bars.length === 0 ? NO_DRAWING : { count: bars.length, loudest: loudestOf(bars), path: wavePath(bars) };
}
