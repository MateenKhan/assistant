import { create } from 'zustand';
import type { ExpectedNote, FeedbackKind, Result } from './tutorial-score';
import { keyOf } from '../../cutting-room/storage/storage-keys';

const BEST_SCORES_KEY = 'composer-tutorial-best';

export type LessonRef = { readonly songId: string; readonly partIndex: number };
export type TutorialPhase = 'idle' | 'listen' | 'count' | 'playing' | 'done';

export type Notice = {
  readonly seq: number;
  readonly pad: number;
  readonly kind: FeedbackKind;
  readonly errorMs: number | null;
};
export type BestScores = Readonly<Record<string, number>>;

export type PadFeedback = {
  readonly seq: number;
  readonly kind: FeedbackKind;
  readonly errorMs: number | null;
  readonly percent: number;
};

type Tutorial = {
  readonly picking: boolean;
  readonly lesson: LessonRef | null;
  readonly phase: TutorialPhase;
  readonly countLeft: number;
  readonly startPerfMs: number;
  readonly expected: readonly ExpectedNote[];
  readonly feedback: Readonly<Record<number, PadFeedback>>;
  readonly judged: number;
  readonly scoreSum: number;
  readonly wrong: number;
  readonly streak: number;
  readonly notices: readonly Notice[];
  readonly result: Result | null;
  readonly newBest: boolean;
  readonly best: BestScores;
};

export const IDLE_LESSON = {
  lesson: null,
  phase: 'idle',
  countLeft: 0,
  startPerfMs: 0,
  expected: [],
  feedback: {},
  judged: 0,
  scoreSum: 0,
  wrong: 0,
  streak: 0,
  notices: [],
  result: null,
  newBest: false,
} as const satisfies Omit<Tutorial, 'picking' | 'best'>;

function withStorage<T>(use: (storage: Storage) => T, fallback: T): T {
  try {
    return use(window.localStorage);
  } catch {
    return fallback;
  }
}

function readBest(): BestScores {
  return withStorage((storage) => {
    const parsed: unknown = JSON.parse(storage.getItem(keyOf(BEST_SCORES_KEY)) ?? '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
  }, {});
}

export const useTutorial = create<Tutorial>(() => ({ picking: false, best: readBest(), ...IDLE_LESSON }));

export function lessonKey(songId: string, partIndex: number): string {
  return `${songId}:${partIndex}`;
}

export function saveBest(lesson: LessonRef, percent: number): boolean {
  const key = lessonKey(lesson.songId, lesson.partIndex);
  const best = useTutorial.getState().best;
  const before = best[key];
  if (before !== undefined && percent <= before) return false;
  const next = { ...best, [key]: percent };
  useTutorial.setState({ best: next });
  withStorage((storage) => storage.setItem(keyOf(BEST_SCORES_KEY), JSON.stringify(next)), undefined);
  return before !== undefined;
}

export function openTutorial(): void {
  useTutorial.setState({ picking: true });
}

export function tutorialShowing(): boolean {
  const { picking, phase } = useTutorial.getState();
  return picking || phase !== 'idle';
}

export function lessonRunning(): boolean {
  const phase = useTutorial.getState().phase;
  return phase === 'listen' || phase === 'count' || phase === 'playing';
}

let stopRunning: () => void = () => undefined;

export function registerLessonStop(stop: () => void): void {
  stopRunning = stop;
}

export function stopRunningLesson(): boolean {
  if (!lessonRunning()) return false;
  stopRunning();
  return true;
}

export function pressTutorial(): void {
  if (stopRunningLesson()) return;
  const state = useTutorial.getState();
  if (state.picking || state.phase !== 'idle') useTutorial.setState({ ...IDLE_LESSON, picking: false });
  else openTutorial();
}
