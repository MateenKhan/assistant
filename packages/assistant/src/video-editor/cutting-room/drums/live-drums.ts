import { MS_PER_SECOND } from '../model/frames';
import type { DrumHits } from './drum-hits';
import { forEachHitBetween, type HitSpan } from './drum-timing';
import { playDrum } from './drum-voice';

export const LIVE_LOOKAHEAD_MS = 150;
export const LIVE_JUMP_MS = 250;

type Live = { drums: DrumHits | null; scheduledUntilMs: number; lastLocalMs: number; readonly sounding: Set<AudioScheduledSourceNode> };

const lives = new Map<string, Live>();
let liveContext: AudioContext | null = null;
let visitContext: AudioContext | null = null;
let visitLive: Live | null = null;
let visitLocalMs = 0;
let visitGain = 0;

export function contextNow(): AudioContext | null {
  if (liveContext) return liveContext;
  if (typeof AudioContext === 'undefined') return null;
  liveContext = new AudioContext();
  return liveContext;
}

export function closeLiveDrums(): void {
  for (const live of lives.values()) silence(live);
  lives.clear();
  visitLive = null;
  visitContext = null;
  const closing = liveContext;
  liveContext = null;
  if (closing && closing.state !== 'closed') void closing.close().catch(() => undefined);
}

function silence(live: Live): void {
  for (const source of live.sounding) {
    try {
      source.stop();
    } catch {
      continue;
    }
  }
  live.sounding.clear();
}

function forget(this: AudioScheduledSourceNode): void {
  for (const live of lives.values()) if (live.sounding.delete(this)) return;
}

function scheduleHit(hitLocalMs: number): void {
  const live = visitLive;
  const context = visitContext;
  if (!live?.drums || !context) return;
  const source = playDrum(context, live.drums.sound, context.currentTime + Math.max(0, hitLocalMs - visitLocalMs) / MS_PER_SECOND, live.drums.level * visitGain);
  live.sounding.add(source);
  source.onended = forget;
}

export function stopDrums(pieceId: string): void {
  const live = lives.get(pieceId);
  if (!live?.drums) return;
  silence(live);
  live.drums = null;
}

export function driveDrums(pieceId: string, drums: DrumHits | undefined, span: HitSpan, localMs: number, playing: boolean, pieceGain: number): void {
  if (!drums || !playing || drums.hitsMs.length === 0) {
    stopDrums(pieceId);
    return;
  }
  const context = contextNow();
  if (!context) return;
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  let live = lives.get(pieceId);
  if (!live) {
    live = { drums: null, scheduledUntilMs: localMs, lastLocalMs: localMs, sounding: new Set() };
    lives.set(pieceId, live);
  }
  const jumped = localMs < live.lastLocalMs || localMs - live.lastLocalMs > LIVE_JUMP_MS;
  if (live.drums !== drums || jumped) {
    silence(live);
    live.drums = drums;
    live.scheduledUntilMs = localMs;
  }
  live.lastLocalMs = localMs;
  const untilMs = localMs + LIVE_LOOKAHEAD_MS;
  if (untilMs <= live.scheduledUntilMs) return;
  visitContext = context;
  visitLive = live;
  visitLocalMs = localMs;
  visitGain = pieceGain;
  forEachHitBetween(drums.hitsMs, span, live.scheduledUntilMs, untilMs, scheduleHit);
  visitLive = null;
  live.scheduledUntilMs = untilMs;
}
