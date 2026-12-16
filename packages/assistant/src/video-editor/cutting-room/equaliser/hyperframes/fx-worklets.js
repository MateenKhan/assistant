const DB_PER_AMPLITUDE_DECADE = 20;
const MS_PER_SECOND = 1000;
const LEAST_TIME_MS = 1e-5;
const LN10_OVER_20 = Math.LN10 / DB_PER_AMPLITUDE_DECADE;
const LEAST_KNEE_RATIO = 1.0001;
const DEFAULT_KNEE_RATIO = 2.83;
const LEAST_ENVELOPE = 1e-9;
const CLOSED_GATE_RATIO = 1e9;
const GRAIN_SECONDS = 0.1;
const WET_RAMP_SECONDS = 0.015;
const MOST_SEMITONES = 12;
const SEMITONES_PER_OCTAVE = 12;
const SETTLED_WET = 1e-4;
const HALF_TURN = 0.5;

const dbToLin = (db) => Math.pow(10, db / DB_PER_AMPLITUDE_DECADE);
const dbToLinFast = (db) => Math.exp(db * LN10_OVER_20);
const kneeWidthDb = (knee) => DB_PER_AMPLITUDE_DECADE * Math.log10(Math.max(LEAST_KNEE_RATIO, knee ?? DEFAULT_KNEE_RATIO));

class EnvBank {
  constructor(attackMs, releaseMs) {
    this.set(attackMs, releaseMs);
    this.values = [];
  }
  set(attackMs, releaseMs) {
    this.a = Math.exp(-1 / (sampleRate * Math.max(LEAST_TIME_MS, attackMs / MS_PER_SECOND)));
    this.r = Math.exp(-1 / (sampleRate * Math.max(LEAST_TIME_MS, releaseMs / MS_PER_SECOND)));
  }
  push(channel, x) {
    const previous = this.values[channel] ?? 0;
    const magnitude = Math.abs(x);
    const coefficient = magnitude > previous ? this.a : this.r;
    const next = magnitude + coefficient * (previous - magnitude);
    this.values[channel] = next;
    return next;
  }
}

function kneeGain(envDb, thresholdDb, ratio, kneeDb) {
  const over = envDb - thresholdDb;
  if (kneeDb > 0 && over > -kneeDb && over < kneeDb) {
    const t = (over + kneeDb) / (2 * kneeDb);
    return -((1 - 1 / ratio) * kneeDb * t * t);
  }
  return over > 0 ? -(over * (1 - 1 / ratio)) : 0;
}

class FxProcessor extends AudioWorkletProcessor {
  constructor(options, attackMs, releaseMs) {
    super();
    this.p = options.processorOptions || {};
    this.attackDefault = attackMs;
    this.releaseDefault = releaseMs;
    this.env = new EnvBank(this.p.attack ?? attackMs, this.p.release ?? releaseMs);
    this.port.onmessage = (event) => {
      if (event.data && event.data.dispose) {
        this.dead = true;
        return;
      }
      this.p = { ...this.p, ...event.data };
      this.env.set(this.p.attack ?? this.attackDefault, this.p.release ?? this.releaseDefault);
    };
  }
}

class HfCompressor extends FxProcessor {
  constructor(options) {
    super(options, 20, 250);
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const p = this.p;
    const makeup = dbToLin(p.makeup ?? 0);
    const mix = p.mix ?? 1;
    const kneeDb = kneeWidthDb(p.knee);
    const thresholdDb = p.threshold ?? -24;
    const ratio = p.ratio ?? 4;
    const kneeStartLin = dbToLin(thresholdDb - kneeDb);
    const dry = 1 - mix;
    for (let channel = 0; channel < input.length; channel += 1) {
      const from = input[channel];
      const to = output[channel];
      for (let at = 0; at < from.length; at += 1) {
        const x = from[at];
        const env = this.env.push(channel, x);
        if (env <= kneeStartLin) {
          to[at] = x * makeup * mix + x * dry;
          continue;
        }
        const envDb = DB_PER_AMPLITUDE_DECADE * Math.log10(env);
        const gain = dbToLinFast(kneeGain(envDb, thresholdDb, ratio, kneeDb));
        to[at] = x * gain * makeup * mix + x * dry;
      }
    }
    return true;
  }
}
registerProcessor('hf-compressor', HfCompressor);

class HfLimiter extends FxProcessor {
  constructor(options) {
    super(options, 5, 50);
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const ceiling = dbToLin(this.p.limit ?? -1);
    const outGain = dbToLin(this.p.level_out ?? 0);
    for (let channel = 0; channel < input.length; channel += 1) {
      const from = input[channel];
      const to = output[channel];
      for (let at = 0; at < from.length; at += 1) {
        const x = from[at];
        const env = this.env.push(channel, x);
        const gain = env > ceiling ? ceiling / env : 1;
        to[at] = x * gain * outGain;
      }
    }
    return true;
  }
}
registerProcessor('hf-limiter', HfLimiter);

class HfGate extends FxProcessor {
  constructor(options) {
    super(options, 1, 100);
    this.gains = [];
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const p = this.p;
    const threshold = dbToLin(p.threshold ?? -35);
    const floor = dbToLin(p.range ?? -24);
    const ratio = p.ratio ?? 10;
    for (let channel = 0; channel < input.length; channel += 1) {
      const from = input[channel];
      const to = output[channel];
      for (let at = 0; at < from.length; at += 1) {
        const x = from[at];
        const env = this.env.push(channel, x);
        let target = 1;
        if (env < threshold) {
          const under = env > LEAST_ENVELOPE ? threshold / env : CLOSED_GATE_RATIO;
          target = Math.max(floor, 1 / Math.pow(under, ratio - 1));
          if (!isFinite(target)) target = floor;
        }
        const held = this.gains[channel] ?? 1;
        const coefficient = target < held ? this.env.r : this.env.a;
        const smoothed = target + coefficient * (held - target);
        this.gains[channel] = smoothed;
        to[at] = x * smoothed;
      }
    }
    return true;
  }
}
registerProcessor('hf-gate', HfGate);

class HfBitcrush extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.p = options.processorOptions || {};
    this.holds = [];
    this.held = [];
    this.port.onmessage = (event) => {
      if (event.data && event.data.dispose) {
        this.dead = true;
        return;
      }
      this.p = { ...this.p, ...event.data };
    };
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const p = this.p;
    const levels = Math.pow(2, (p.bits ?? 8) - 1);
    const step = Math.max(1, Math.round(p.samples ?? 1));
    const mix = p.mix ?? 1;
    for (let channel = 0; channel < input.length; channel += 1) {
      const from = input[channel];
      const to = output[channel];
      if (this.held[channel] === undefined) this.held[channel] = Math.round(from[0] * levels) / levels;
      if (this.holds[channel] === undefined) this.holds[channel] = 0;
      for (let at = 0; at < from.length; at += 1) {
        if (this.holds[channel] === 0) this.held[channel] = Math.round(from[at] * levels) / levels;
        to[at] = this.held[channel] * mix + from[at] * (1 - mix);
        this.holds[channel] = (this.holds[channel] + 1) % step;
      }
    }
    return true;
  }
}
registerProcessor('hf-bitcrush', HfBitcrush);

function readTap(ring, write, delaySamples) {
  const length = ring.length;
  const position = (write - 1 - delaySamples + length) % length;
  const first = Math.floor(position);
  const fraction = position - first;
  const second = (first + 1) % length;
  return ring[first] * (1 - fraction) + ring[second] * fraction;
}

function crossfade(phase) {
  return Math.sin(Math.PI * phase);
}

class HfPitchshift extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.p = options.processorOptions || {};
    this.grain = Math.round(sampleRate * GRAIN_SECONDS);
    this.buf = [];
    this.write = 0;
    this.phase = 0;
    this.filled = 0;
    this.wet = 0;
    this.wetTarget = 0;
    this.wetCoef = Math.exp(-1 / (sampleRate * WET_RAMP_SECONDS));
    this.port.onmessage = (event) => {
      if (event.data && event.data.dispose) {
        this.dead = true;
        return;
      }
      this.p = { ...this.p, ...event.data };
    };
  }
  passThrough(input, output, count, ringLength) {
    let write = this.write;
    for (let at = 0; at < count; at += 1) {
      for (let channel = 0; channel < input.length; channel += 1) {
        const x = input[channel][at];
        this.buf[channel][write] = x;
        output[channel][at] = x;
      }
      write = (write + 1) % ringLength;
    }
    this.write = write;
    this.filled = Math.min(this.grain, this.filled + count);
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length) return true;
    const p = this.p;
    const semitones = Math.max(-MOST_SEMITONES, Math.min(MOST_SEMITONES, p.semitones ?? 0));
    const mix = Math.max(0, Math.min(1, p.mix ?? 1));
    const grain = this.grain;
    const ringLength = grain * 2;
    const count = input[0] ? input[0].length : 0;
    for (let channel = 0; channel < input.length; channel += 1) {
      if (!this.buf[channel]) this.buf[channel] = new Float32Array(ringLength);
    }
    this.wetTarget = semitones === 0 ? 0 : mix;
    if (this.wetTarget === 0 && this.wet < SETTLED_WET) {
      this.wet = 0;
      this.passThrough(input, output, count, ringLength);
      return true;
    }
    const ratio = Math.pow(2, semitones / SEMITONES_PER_OCTAVE);
    const increment = (1 - ratio) / grain;
    let write = this.write;
    let phase = this.phase;
    let filled = this.filled;
    let wetNow = this.wet;
    const target = this.wetTarget;
    const coefficient = this.wetCoef;
    for (let at = 0; at < count; at += 1) {
      phase += increment;
      phase -= Math.floor(phase);
      const phaseB = (phase + HALF_TURN) % 1;
      const gainA = crossfade(phase);
      const gainB = crossfade(phaseB);
      const warm = filled >= grain ? 1 : filled / grain;
      wetNow = target + coefficient * (wetNow - target);
      const wetMix = wetNow * warm;
      for (let channel = 0; channel < input.length; channel += 1) {
        const ring = this.buf[channel];
        const x = input[channel][at];
        ring[write] = x;
        const shifted = readTap(ring, write, phase * grain) * gainA + readTap(ring, write, phaseB * grain) * gainB;
        output[channel][at] = x * (1 - wetMix) + shifted * wetMix;
      }
      write = (write + 1) % ringLength;
      if (filled < grain) filled += 1;
    }
    this.write = write;
    this.phase = phase;
    this.filled = filled;
    this.wet = wetNow;
    return true;
  }
}
registerProcessor('hf-pitchshift', HfPitchshift);
