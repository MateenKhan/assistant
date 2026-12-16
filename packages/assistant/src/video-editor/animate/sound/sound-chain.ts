import { equaliserChain, needsWorklets, type SoundChain } from '../legacy/cutting-room/equaliser/eq-chain';
import type { Equaliser } from '../legacy/cutting-room/equaliser/equaliser';
import { ensureFxWorklets, fxWorkletsReady } from '../legacy/cutting-room/equaliser/hyperframes/fx-worklet-loader';
import { plainGate } from './plain-gate';

const GATE_TYPE = 'gate';
const PLAIN_MARK = ':plain';

function numberOf(value: number | string | undefined): number {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function worksPlain(context: BaseAudioContext, equaliser: Equaliser | undefined): boolean {
  return needsWorklets(equaliser) && !fxWorkletsReady(context);
}

export function plainMark(context: BaseAudioContext, equaliser: Equaliser | undefined): string {
  return worksPlain(context, equaliser) ? PLAIN_MARK : '';
}

export function whenWorkletsArrive(context: BaseAudioContext, equaliser: Equaliser | undefined, then: () => void): void {
  if (worksPlain(context, equaliser)) void ensureFxWorklets(context).then((ready) => ready && then());
}

export function heardChain(context: BaseAudioContext, equaliser: Equaliser): SoundChain {
  const effects = equaliser.effects ?? [];
  const at = fxWorkletsReady(context) ? -1 : effects.findIndex((node) => node.type === GATE_TYPE);
  const gateNode = effects[at];
  if (!gateNode) return equaliserChain(context, equaliser);
  const head = equaliserChain(context, { ...equaliser, effects: effects.slice(0, at) });
  const gate = plainGate(context, numberOf(gateNode.params.threshold), numberOf(gateNode.params.range));
  const tail = equaliserChain(context, { points: [], effects: effects.slice(at + 1) });
  head.output.connect(gate.input);
  gate.output.connect(tail.input);
  return {
    input: head.input,
    output: tail.output,
    built: [...head.built, gateNode, ...tail.built],
    left: [...head.left, ...tail.left],
    dispose: () => {
      head.dispose();
      gate.dispose();
      tail.dispose();
    },
  };
}
