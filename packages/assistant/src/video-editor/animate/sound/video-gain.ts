import { contextNow } from '../legacy/cutting-room/drums/live-drums';

const routes = new WeakMap<HTMLMediaElement, GainNode | null>();

function routeOf(element: HTMLMediaElement): GainNode | null {
  if (routes.has(element)) return routes.get(element) ?? null;
  const context = contextNow();
  let gain: GainNode | null = null;
  if (context) {
    try {
      const source = context.createMediaElementSource(element);
      gain = context.createGain();
      source.connect(gain).connect(context.destination);
    } catch {
      gain = null;
    }
  }
  routes.set(element, gain);
  return gain;
}

export function setElementGain(element: HTMLMediaElement, gain: number): void {
  element.muted = gain <= 0;
  const node = routeOf(element);
  if (!node) {
    element.volume = Math.max(0, Math.min(1, gain));
    return;
  }
  element.volume = 1;
  node.gain.value = Math.max(0, gain);
  const context = node.context as AudioContext;
  if (context.state === 'suspended' && !element.paused) void context.resume().catch(() => undefined);
}
