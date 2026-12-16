import type { Equaliser } from './equaliser';
import { buildFxChain, type FxChain } from './hyperframes/fx-graph';
import { needsWorklet } from './hyperframes/fx-registry';
import { soundNodes } from './sound-nodes';

export type SoundChain = FxChain;

export function equaliserChain(context: BaseAudioContext, equaliser: Equaliser): SoundChain {
  return buildFxChain(context, soundNodes(equaliser));
}

export function needsWorklets(equaliser: Equaliser | undefined): boolean {
  return equaliser !== undefined && soundNodes(equaliser).some(needsWorklet);
}

export function releaseChain(chain: SoundChain): void {
  chain.dispose();
}
