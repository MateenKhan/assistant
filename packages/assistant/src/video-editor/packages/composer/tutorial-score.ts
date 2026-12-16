export const PERFECT_WINDOW_MS = 30;
export const HIT_WINDOW_MS = 250;
export const SCORED_HOLD_MS = 400;
const TIMING_SHARE = 0.7;
const HOLD_SHARE = 0.3;
const PERCENT = 100;
const KING_PERCENT = 90;
const GOOD_PERCENT = 60;
const POOR_PERCENT = 30;

export type ExpectedNote = {
  readonly index: number;
  readonly pad: number;
  readonly atPerfMs: number;
  readonly holdMs?: number;
  readonly chord?: true;
};

export type TimingKind = 'perfect' | 'early' | 'late';
export type NoteKind = TimingKind | 'missed';
export type FeedbackKind = NoteKind | 'wrong';
export type Rank = 'king' | 'good' | 'poor' | 'bad';

export type JudgedNote = {
  readonly index: number;
  readonly kind: NoteKind;
  readonly errorMs: number | null;
  readonly score: number;
};

export type Result = {
  readonly percent: number;
  readonly rank: Rank;
  readonly perfect: number;
  readonly early: number;
  readonly late: number;
  readonly missed: number;
  readonly wrong: number;
  readonly meanErrorMs: number | null;
  readonly notes: readonly JudgedNote[];
};

export function timingScore(errorMs: number): number {
  const off = Math.abs(errorMs);
  if (off <= PERFECT_WINDOW_MS) return 1;
  if (off >= HIT_WINDOW_MS) return 0;
  return 1 - (off - PERFECT_WINDOW_MS) / (HIT_WINDOW_MS - PERFECT_WINDOW_MS);
}

export function timingKind(errorMs: number): TimingKind {
  if (Math.abs(errorMs) <= PERFECT_WINDOW_MS) return 'perfect';
  return errorMs < 0 ? 'early' : 'late';
}

export function scoresHold(holdMs: number | undefined): holdMs is number {
  return holdMs !== undefined && holdMs >= SCORED_HOLD_MS;
}

export function holdScore(heldMs: number, wantedMs: number): number {
  return wantedMs <= 0 ? 1 : Math.min(1, Math.max(0, heldMs) / wantedMs);
}

export function noteScore(timing: number, hold: number | null): number {
  return hold === null ? timing : TIMING_SHARE * timing + HOLD_SHARE * hold;
}

export function percentOf(score: number): number {
  return Math.round(PERCENT * score);
}

export function isMissed(note: ExpectedNote, nowPerfMs: number): boolean {
  return nowPerfMs - note.atPerfMs > HIT_WINDOW_MS;
}

export function matchPress(
  expected: readonly ExpectedNote[],
  settled: ArrayLike<number>,
  from: number,
  pad: number,
  perfMs: number,
): number {
  for (let at = from; at < expected.length; at += 1) {
    const note = expected[at];
    const errorMs = perfMs - note.atPerfMs;
    if (errorMs < -HIT_WINDOW_MS) return -1;
    if (settled[at] === 0 && note.pad === pad && errorMs <= HIT_WINDOW_MS) return at;
  }
  return -1;
}

export function rankOf(percent: number): Rank {
  if (percent >= KING_PERCENT) return 'king';
  if (percent >= GOOD_PERCENT) return 'good';
  if (percent >= POOR_PERCENT) return 'poor';
  return 'bad';
}

export function lessonResult(notes: readonly JudgedNote[], wrong: number): Result {
  const counts: Record<NoteKind, number> = { perfect: 0, early: 0, late: 0, missed: 0 };
  let total = 0;
  let errorSum = 0;
  let hits = 0;
  for (const note of notes) {
    counts[note.kind] += 1;
    total += note.score;
    if (note.errorMs === null) continue;
    errorSum += Math.abs(note.errorMs);
    hits += 1;
  }
  const attempts = notes.length + wrong;
  const percent = attempts === 0 ? 0 : percentOf(total / attempts);
  return {
    percent,
    rank: rankOf(percent),
    ...counts,
    wrong,
    meanErrorMs: hits === 0 ? null : errorSum / hits,
    notes,
  };
}
