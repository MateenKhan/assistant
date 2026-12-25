import type { CardDevice } from './answer-card';

export function deviceByPointer(): CardDevice {
  return globalThis.matchMedia?.('(pointer: coarse)').matches ? 'phone' : 'desktop';
}
