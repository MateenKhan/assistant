import { bandsOf, PEAK_Q, type Equaliser } from './equaliser';
import { fxNode, type FxNode } from './hyperframes/fx-registry';

export type FilterType = 'peaking' | 'lowshelf' | 'highshelf' | 'highpass' | 'lowpass';

export type Filter = { readonly type: FilterType; readonly hz: number; readonly db: number; readonly q: number };

const FILTER_TYPES: ReadonlySet<string> = new Set<FilterType>(['peaking', 'lowshelf', 'highshelf', 'highpass', 'lowpass']);

export function soundNodes(equaliser: Equaliser): FxNode[] {
  const bands = bandsOf(equaliser)
    .filter((band) => band.db !== 0)
    .map((band) => fxNode(band.type, { frequency: band.hz, gain: band.db, q: PEAK_Q }));
  return [...bands, ...(equaliser.effects ?? [])];
}

function numberOf(value: number | string | undefined, otherwise: number): number {
  return typeof value === 'number' ? value : otherwise;
}

export function filtersOf(equaliser: Equaliser): Filter[] {
  return soundNodes(equaliser)
    .filter((node) => FILTER_TYPES.has(node.type))
    .map((node) => ({ type: node.type as FilterType, hz: numberOf(node.params.frequency, 0), db: numberOf(node.params.gain, 0), q: numberOf(node.params.q, PEAK_Q) }));
}
