import { isDrumSound, type DrumSound } from '../drums/drum-kit';
import { MS_PER_SECOND } from '../model/frames';

export const BEAT_GRIDS = [8, 16] as const;
export type BeatGridSize = (typeof BEAT_GRIDS)[number];

export type PatternHit = { readonly sound: DrumSound; readonly step: number };

export type BeatPattern = { readonly bpm: number; readonly loopBeats: number; readonly grid: BeatGridSize; readonly hits: readonly PatternHit[] };

export type PlacedTap = { readonly step: number; readonly atMs: number };

export const MS_PER_MINUTE = 60_000;
export const STEPS_PER_BEAT = 4;
export const BEATS_PER_BAR = 4;
export const DEFAULT_BPM = 100;
export const LEAST_BPM = 40;
export const MOST_BPM = 240;
export const DEFAULT_LOOP_SECONDS = 6;
export const LEAST_LOOP_BEATS = 1;
export const MOST_LOOP_BEATS = 64;
export const DEFAULT_GRID: BeatGridSize = 8;
export const PATTERN_HIT_LEVEL = 0.7;
const FINEST_GRID = 16;

export function beatMsOf(bpm: number): number {
  return MS_PER_MINUTE / bpm;
}

export function stepMsOf(bpm: number): number {
  return beatMsOf(bpm) / STEPS_PER_BEAT;
}

export function loopMsOf(pattern: Pick<BeatPattern, 'bpm' | 'loopBeats'>): number {
  return pattern.loopBeats * beatMsOf(pattern.bpm);
}

export function loopStepsOf(pattern: Pick<BeatPattern, 'loopBeats'>): number {
  return pattern.loopBeats * STEPS_PER_BEAT;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export function fittedBpm(bpm: number): number {
  return Number.isFinite(bpm) ? clamp(Math.round(bpm), LEAST_BPM, MOST_BPM) : DEFAULT_BPM;
}

export function fittedLoopBeats(beats: number): number {
  return Number.isFinite(beats) ? clamp(Math.round(beats), LEAST_LOOP_BEATS, MOST_LOOP_BEATS) : LEAST_LOOP_BEATS;
}

export function loopBeatsNearest(bpm: number, seconds: number): number {
  return fittedLoopBeats((seconds * MS_PER_SECOND) / beatMsOf(bpm));
}

export function loopBeatsOfBars(bars: number): number {
  return fittedLoopBeats(bars * BEATS_PER_BAR);
}

export function loopBeatsOfSeconds(bpm: number, seconds: number): number {
  return loopBeatsNearest(bpm, seconds);
}

export function newPattern(bpm = DEFAULT_BPM): BeatPattern {
  const fitted = fittedBpm(bpm);
  return { bpm: fitted, loopBeats: loopBeatsNearest(fitted, DEFAULT_LOOP_SECONDS), grid: DEFAULT_GRID, hits: [] };
}

function stepsPerGridStep(grid: BeatGridSize): number {
  return FINEST_GRID / grid;
}

export function placedTap(pattern: BeatPattern, patternMs: number): PlacedTap {
  const stepMs = stepMsOf(pattern.bpm);
  const per = stepsPerGridStep(pattern.grid);
  const steps = Math.round(patternMs / stepMs / per) * per;
  const loopSteps = loopStepsOf(pattern);
  return { step: ((steps % loopSteps) + loopSteps) % loopSteps, atMs: steps * stepMs };
}

export function quantisedStep(pattern: BeatPattern, patternMs: number): number {
  return placedTap(pattern, patternMs).step;
}

const byStep = (one: PatternHit, other: PatternHit): number => one.step - other.step || one.sound.localeCompare(other.sound);

export function hasHit(pattern: BeatPattern, hit: PatternHit): boolean {
  return pattern.hits.some((each) => each.step === hit.step && each.sound === hit.sound);
}

export function withHit(pattern: BeatPattern, hit: PatternHit): BeatPattern {
  if (hasHit(pattern, hit)) return pattern;
  return { ...pattern, hits: [...pattern.hits, hit].sort(byStep) };
}

export function forEachPatternHit(pattern: BeatPattern, fromMs: number, toMs: number, visit: (atMs: number, sound: DrumSound) => void): void {
  const loopMs = loopMsOf(pattern);
  const loopSteps = loopStepsOf(pattern);
  const stepMs = stepMsOf(pattern.bpm);
  if (pattern.hits.length === 0 || loopMs <= 0 || toMs <= fromMs) return;
  for (let loop = Math.max(0, Math.floor(fromMs / loopMs)); loop * loopMs < toMs; loop += 1) {
    const loopStartMs = loop * loopMs;
    for (const hit of pattern.hits) {
      if (hit.step >= loopSteps) break;
      const atMs = loopStartMs + hit.step * stepMs;
      if (atMs >= toMs) return;
      if (atMs >= fromMs) visit(atMs, hit.sound);
    }
  }
}

export type TimedHit = { readonly atMs: number; readonly sound: DrumSound };

export function patternHitTimes(pattern: BeatPattern, inMs: number, lengthMs: number): TimedHit[] {
  const timed: TimedHit[] = [];
  forEachPatternHit(pattern, inMs, inMs + lengthMs, (atMs, sound) => timed.push({ atMs: atMs - inMs, sound }));
  return timed;
}

export function tempoFromBeats(beatsMs: readonly number[]): number | null {
  if (beatsMs.length < 2) return null;
  const gaps: number[] = [];
  for (let index = 1; index < beatsMs.length; index += 1) if (beatsMs[index] > beatsMs[index - 1]) gaps.push(beatsMs[index] - beatsMs[index - 1]);
  if (gaps.length === 0) return null;
  gaps.sort((one, other) => one - other);
  return fittedBpm(MS_PER_MINUTE / gaps[Math.floor(gaps.length / 2)]);
}

const isGrid = (value: unknown): value is BeatGridSize => (BEAT_GRIDS as readonly unknown[]).includes(value);
const isStep = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MOST_LOOP_BEATS * STEPS_PER_BEAT;

function restoredHits(saved: unknown): PatternHit[] {
  if (!Array.isArray(saved)) return [];
  const seen = new Set<string>();
  const hits: PatternHit[] = [];
  for (const each of saved as { readonly sound?: unknown; readonly step?: unknown }[]) {
    if (!each || !isDrumSound(each.sound) || !isStep(each.step)) continue;
    const key = `${each.step}:${each.sound}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ sound: each.sound, step: each.step });
  }
  return hits.sort(byStep);
}

export function restoredPattern(saved: unknown): BeatPattern | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const value = saved as { readonly bpm?: unknown; readonly loopBeats?: unknown; readonly grid?: unknown; readonly hits?: unknown };
  if (typeof value.bpm !== 'number' || typeof value.loopBeats !== 'number' || !Number.isFinite(value.bpm) || !Number.isFinite(value.loopBeats)) return undefined;
  return { bpm: fittedBpm(value.bpm), loopBeats: fittedLoopBeats(value.loopBeats), grid: isGrid(value.grid) ? value.grid : DEFAULT_GRID, hits: restoredHits(value.hits) };
}
