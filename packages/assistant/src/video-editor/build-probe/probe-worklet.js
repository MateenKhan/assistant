const PROBE_LEVEL = 0.25;

class BuildProbeProcessor extends AudioWorkletProcessor {
  process(_inputs, outputs) {
    for (const channel of outputs[0]) channel.fill(PROBE_LEVEL);
    return true;
  }
}

registerProcessor('build-probe', BuildProbeProcessor);
