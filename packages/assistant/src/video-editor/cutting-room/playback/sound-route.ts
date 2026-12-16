import { equaliserChain, needsWorklets, releaseChain, type SoundChain } from '../equaliser/eq-chain';
import { ensureFxWorklets, fxWorkletsReady } from '../equaliser/hyperframes/fx-worklet-loader';
import { FLAT, type Equaliser } from '../equaliser/equaliser';

export const LEVEL_FFT_SIZE = 8192;
export const LEVEL_SMOOTHING = 0.6;
const MAX_ELEMENT_VOLUME = 1;
const SHAPED_ATTRIBUTE = 'data-shaped';
export const SEEK_RAMP_S = 0.01;
const SILENT = 0;

type Route = { readonly context: AudioContext; readonly source: MediaElementAudioSourceNode; readonly gain: GainNode; readonly analyser: AnalyserNode; chain: SoundChain; equaliser: Equaliser | undefined; dipped: boolean; rampEndS: number };

let routes = new WeakMap<HTMLMediaElement, Route>();
const routeByItem = new Map<string, Route>();
let sharedContext: AudioContext | null = null;
let listenedItem: string | null = null;

function contextNow(): AudioContext | null {
  if (sharedContext) return sharedContext;
  if (typeof AudioContext === 'undefined') return null;
  sharedContext = new AudioContext();
  return sharedContext;
}

function newRoute(element: HTMLMediaElement): Route | null {
  const context = contextNow();
  if (!context) return null;
  const source = context.createMediaElementSource(element);
  element.setAttribute(SHAPED_ATTRIBUTE, 'true');
  const gain = context.createGain();
  const analyser = context.createAnalyser();
  analyser.fftSize = LEVEL_FFT_SIZE;
  analyser.smoothingTimeConstant = LEVEL_SMOOTHING;
  gain.connect(analyser).connect(context.destination);
  const chain = equaliserChain(context, FLAT);
  source.connect(chain.input);
  chain.output.connect(gain);
  return { context, source, gain, analyser, chain, equaliser: undefined, dipped: false, rampEndS: 0 };
}

function rebuild(route: Route, equaliser: Equaliser | undefined): void {
  route.source.disconnect();
  releaseChain(route.chain);
  route.chain = equaliserChain(route.context, equaliser ?? FLAT);
  route.source.connect(route.chain.input);
  route.chain.output.connect(route.gain);
}

function reshape(route: Route, equaliser: Equaliser | undefined): void {
  route.equaliser = equaliser;
  rebuild(route, equaliser);
  if (!needsWorklets(equaliser) || fxWorkletsReady(route.context)) return;
  void ensureFxWorklets(route.context).then((ready) => {
    if (ready && route.equaliser === equaliser) rebuild(route, equaliser);
  });
}

export function closeSoundRoutes(): void {
  routes = new WeakMap();
  routeByItem.clear();
  listenedItem = null;
  const closing = sharedContext;
  sharedContext = null;
  if (closing && closing.state !== 'closed') void closing.close().catch(() => undefined);
}

export function listenTo(itemId: string | null): void {
  listenedItem = itemId;
}

export function routeSound(itemId: string, element: HTMLMediaElement, equaliser: Equaliser | undefined): void {
  let route = routes.get(element);
  if (!route) {
    if (!equaliser && listenedItem !== itemId) return;
    const made = newRoute(element);
    if (!made) return;
    route = made;
    routes.set(element, route);
  }
  routeByItem.set(itemId, route);
  if (route.equaliser !== equaliser) reshape(route, equaliser);
}

export function forgetSound(itemId: string): void {
  routeByItem.delete(itemId);
}

function rampTo(route: Route, level: number): void {
  const now = route.context.currentTime;
  const gain = route.gain.gain;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(level, now + SEEK_RAMP_S);
  route.rampEndS = now + SEEK_RAMP_S;
}

export function dipForSeek(element: HTMLMediaElement): void {
  const route = routes.get(element);
  if (!route) return;
  rampTo(route, SILENT);
  route.dipped = true;
}

function levelRoute(route: Route, element: HTMLMediaElement, level: number): void {
  if (route.dipped) {
    if (element.seeking) return;
    route.dipped = false;
    rampTo(route, level);
    return;
  }
  if (route.context.currentTime >= route.rampEndS) route.gain.gain.value = level;
}

export function setSoundLevel(element: HTMLMediaElement, level: number, playing: boolean): void {
  const route = routes.get(element);
  if (!route) {
    element.volume = Math.min(MAX_ELEMENT_VOLUME, level);
    return;
  }
  if (element.volume !== MAX_ELEMENT_VOLUME) element.volume = MAX_ELEMENT_VOLUME;
  levelRoute(route, element, level);
  if (playing && route.context.state === 'suspended') void route.context.resume().catch(() => undefined);
}

export function isRouted(element: HTMLMediaElement): boolean {
  return routes.has(element);
}

export function levelReader(itemId: string): { readonly analyser: AnalyserNode; readonly sampleRate: number } | null {
  const route = routeByItem.get(itemId);
  return route ? { analyser: route.analyser, sampleRate: route.context.sampleRate } : null;
}
