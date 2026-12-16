const DETECTOR_CEILING = 0.05;
const DETECTOR_SMOOTH_HZ = 30;
const VALVE_SMOOTH_HZ = 8;
const LOOK_AHEAD_S = 0.01;
const CURVE_POINTS = 8193;
const MEAN_TO_PEAK = Math.PI / 2;
const DB_PER_DECADE = 20;
const RECTIFIER: readonly number[] = [1, 0, 1];

export type PlainGate = {
  readonly input: AudioNode;
  readonly output: AudioNode;
  readonly dispose: () => void;
};

function linear(db: number): number {
  return 10 ** (db / DB_PER_DECADE);
}

function openingCurve(threshold: number, closed: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(CURVE_POINTS);
  for (let index = 0; index < CURVE_POINTS; index += 1) {
    const level = Math.abs((index / (CURVE_POINTS - 1)) * 2 - 1);
    const open = Math.min(1, Math.max(0, (level - threshold) / threshold));
    curve[index] = (1 - closed) * open;
  }
  return curve;
}

function lowpass(context: BaseAudioContext, hz: number): BiquadFilterNode {
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = hz;
  return filter;
}

export function plainGate(context: BaseAudioContext, thresholdDb: number, rangeDb: number): PlainGate {
  const closed = linear(rangeDb);
  const input = context.createGain();
  const wait = context.createDelay(LOOK_AHEAD_S * 2);
  wait.delayTime.value = LOOK_AHEAD_S;
  const valve = context.createGain();
  valve.gain.value = closed;
  const rectifier = context.createWaveShaper();
  rectifier.curve = new Float32Array(RECTIFIER);
  const detector = lowpass(context, DETECTOR_SMOOTH_HZ);
  const fill = context.createGain();
  fill.gain.value = MEAN_TO_PEAK / DETECTOR_CEILING;
  const opening = context.createWaveShaper();
  opening.curve = openingCurve(linear(thresholdDb) / DETECTOR_CEILING, closed);
  const settle = lowpass(context, VALVE_SMOOTH_HZ);
  input.connect(wait).connect(valve);
  input.connect(rectifier).connect(detector).connect(fill).connect(opening).connect(settle).connect(valve.gain);
  const nodes: readonly AudioNode[] = [input, wait, valve, rectifier, detector, fill, opening, settle];
  return {
    input,
    output: valve,
    dispose: () => {
      for (const node of nodes) node.disconnect();
    },
  };
}
