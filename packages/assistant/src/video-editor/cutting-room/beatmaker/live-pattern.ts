import { contextNow, LIVE_JUMP_MS, LIVE_LOOKAHEAD_MS } from '../drums/live-drums';
import type { DrumSound } from '../drums/drum-kit';
import { playDrum } from '../drums/drum-voice';
import { MS_PER_SECOND } from '../model/frames';
import { audioDurationMs, audioGainAt, type AudioClip } from '../model/timeline';
import { forEachPatternHit, PATTERN_HIT_LEVEL, type BeatPattern } from './beat-pattern';

type Live = { pattern: BeatPattern | null; scheduledUntilMs: number; lastLocalMs: number; readonly sounding: Set<AudioScheduledSourceNode> };

const lives = new Map<string, Live>();
const soundedByPiece = new Map<string, Set<string>>();
let visitContext: AudioContext | null = null;
let visitLive: Live | null = null;
let visitClip: AudioClip | null = null;
let visitLocalMs = 0;
let visitSounded: Set<string> | undefined;

const soundedKey = (sourceMs: number, sound: DrumSound): string => `${Math.round(sourceMs)}:${sound}`;

export function scheduledThroughMs(pieceId: string): number | null {
  const live = lives.get(pieceId);
  return live?.pattern ? live.scheduledUntilMs : null;
}

export function markSounded(pieceId: string, sourceMs: number, sound: DrumSound): void {
  let sounded = soundedByPiece.get(pieceId);
  if (!sounded) {
    sounded = new Set();
    soundedByPiece.set(pieceId, sounded);
  }
  sounded.add(soundedKey(sourceMs, sound));
}

function forget(this: AudioScheduledSourceNode): void {
  for (const live of lives.values()) if (live.sounding.delete(this)) return;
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

export function stopPattern(pieceId: string): void {
  soundedByPiece.delete(pieceId);
  const live = lives.get(pieceId);
  if (!live?.pattern) return;
  silence(live);
  live.pattern = null;
}

function scheduleHit(sourceMs: number, sound: DrumSound): void {
  const live = visitLive;
  const context = visitContext;
  const clip = visitClip;
  if (!live || !context || !clip) return;
  if (visitSounded?.delete(soundedKey(sourceMs, sound))) return;
  const localMs = sourceMs - clip.inMs;
  const source = playDrum(context, sound, context.currentTime + Math.max(0, localMs - visitLocalMs) / MS_PER_SECOND, PATTERN_HIT_LEVEL * audioGainAt(clip, clip.startMs + localMs));
  live.sounding.add(source);
  source.onended = forget;
}

export function drivePattern(clip: AudioClip, filmMs: number, playing: boolean, silenced: boolean): void {
  const pattern = clip.beatmaker;
  const localMs = filmMs - clip.startMs;
  const lengthMs = audioDurationMs(clip);
  if (!pattern || !playing || silenced || clip.volume <= 0 || localMs < 0 || localMs >= lengthMs) {
    stopPattern(clip.id);
    return;
  }
  const context = contextNow();
  if (!context) return;
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  let live = lives.get(clip.id);
  if (!live) {
    live = { pattern: null, scheduledUntilMs: localMs, lastLocalMs: localMs, sounding: new Set() };
    lives.set(clip.id, live);
  }
  const jumped = localMs < live.lastLocalMs || localMs - live.lastLocalMs > LIVE_JUMP_MS;
  if (jumped) silence(live);
  if (jumped || live.pattern === null) live.scheduledUntilMs = localMs;
  live.pattern = pattern;
  live.lastLocalMs = localMs;
  const untilMs = Math.min(lengthMs, localMs + LIVE_LOOKAHEAD_MS);
  if (untilMs <= live.scheduledUntilMs) return;
  visitContext = context;
  visitLive = live;
  visitClip = clip;
  visitLocalMs = localMs;
  visitSounded = soundedByPiece.get(clip.id);
  forEachPatternHit(pattern, clip.inMs + live.scheduledUntilMs, clip.inMs + untilMs, scheduleHit);
  visitLive = null;
  visitClip = null;
  live.scheduledUntilMs = untilMs;
}
