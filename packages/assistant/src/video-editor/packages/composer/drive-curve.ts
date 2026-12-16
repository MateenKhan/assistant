const CURVE_POINTS = 1024;

const curves = new Map<string, Float32Array<ArrayBuffer>>();

export function driveCurve(drive: number, steps = 0): Float32Array<ArrayBuffer> {
  const key = `${drive}:${steps}`;
  const kept = curves.get(key);
  if (kept) return kept;
  const curve = new Float32Array(CURVE_POINTS);
  const full = Math.tanh(drive);
  for (let index = 0; index < CURVE_POINTS; index += 1) {
    const input = (index / (CURVE_POINTS - 1)) * 2 - 1;
    const shaped = Math.tanh(drive * input) / full;
    curve[index] = steps > 0 ? Math.round(shaped * steps) / steps : shaped;
  }
  curves.set(key, curve);
  return curve;
}

export function driveStage(context: BaseAudioContext, drive: number, steps = 0): WaveShaperNode {
  const shaper = context.createWaveShaper();
  shaper.curve = driveCurve(drive, steps);
  return shaper;
}

const LIMIT_REACH = 2;
const LIMIT_KNEE = 0.8;
const LIMIT_POINTS = 4097;

let limitCurve: Float32Array<ArrayBuffer> | null = null;

function limited(level: number): number {
  const size = Math.abs(level);
  if (size <= LIMIT_KNEE) return level;
  const room = 1 - LIMIT_KNEE;
  return Math.sign(level) * (LIMIT_KNEE + room * Math.tanh((size - LIMIT_KNEE) / room));
}

export function limitedInto(context: BaseAudioContext, destination: AudioNode): AudioNode {
  if (!limitCurve) {
    limitCurve = new Float32Array(LIMIT_POINTS);
    for (let index = 0; index < LIMIT_POINTS; index += 1) limitCurve[index] = limited(((index / (LIMIT_POINTS - 1)) * 2 - 1) * LIMIT_REACH);
  }
  const fitted = context.createGain();
  fitted.gain.value = 1 / LIMIT_REACH;
  const shaper = context.createWaveShaper();
  shaper.curve = limitCurve;
  fitted.connect(shaper).connect(destination);
  return fitted;
}
