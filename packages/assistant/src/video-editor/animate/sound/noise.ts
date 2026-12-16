import type { Equaliser } from '../legacy/cutting-room/equaliser/equaliser';
import { type FxNode, fxNode } from '../legacy/cutting-room/equaliser/hyperframes/fx-registry';
import type { AudioClip } from '../legacy/cutting-room/model/timeline';

export const NOISE_DEFAULT_STRENGTH = 0.5;
const HIGH_PASS_LEAST_HZ = 50;
const HIGH_PASS_SPAN_HZ = 130;
const GATE_LEAST_THRESHOLD_DB = -70;
const GATE_THRESHOLD_SPAN_DB = 32;
const GATE_LEAST_RANGE_DB = -10;
const GATE_RANGE_SPAN_DB = 30;
const GATE_RATIO = 10;
const GATE_ATTACK_MS = 2;
const GATE_RELEASE_MS = 120;

export function noiseNodes(strength: number): FxNode[] {
  const share = Math.min(1, Math.max(0, strength));
  return [
    fxNode('highpass', {
      frequency: HIGH_PASS_LEAST_HZ + share * HIGH_PASS_SPAN_HZ,
    }),
    fxNode('gate', {
      threshold: GATE_LEAST_THRESHOLD_DB + share * GATE_THRESHOLD_SPAN_DB,
      range: GATE_LEAST_RANGE_DB - share * GATE_RANGE_SPAN_DB,
      ratio: GATE_RATIO,
      attack: GATE_ATTACK_MS,
      release: GATE_RELEASE_MS,
    }),
  ];
}

export function heardEqualiser(equaliser: Equaliser | undefined, strength: number | undefined): Equaliser | undefined {
  if (strength === undefined) return equaliser;
  const base = equaliser ?? { points: [] };
  return {
    ...base,
    effects: [...noiseNodes(strength), ...(base.effects ?? [])],
  };
}

export function heardClip(clip: AudioClip, strength: number | undefined): AudioClip {
  const equaliser = heardEqualiser(clip.equaliser, strength);
  return equaliser ? { ...clip, equaliser } : clip;
}
