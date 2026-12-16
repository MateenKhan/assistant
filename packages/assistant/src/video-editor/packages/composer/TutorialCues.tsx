import { useLayoutEffect, useMemo, useRef } from 'react';
import { beatMs } from './composer-model';
import styles from './tutorial.module.css';
import type { ExpectedNote } from './tutorial-score';
import { tutorialSong } from './tutorial-songs';
import { type PadFeedback, useTutorial } from './tutorial-store';

export const RING_LEAD_BEATS = 1;
const RING_START_SCALE = 0.15;
const RING_START_OPACITY = 0.55;
const HIT_FLASH_MS = 220;
const FALLBACK_BEAT_MS = 500;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

type Stage = Readonly<{ startPerfMs: number; durationMs: number; keyframes: Keyframe[] }>;

function playAt(element: Element | null, stage: Stage): Animation | null {
  if (!element) return null;
  const animation = element.animate(stage.keyframes, { duration: stage.durationMs, easing: 'linear', fill: 'none' });
  animation.startTime = stage.startPerfMs;
  return animation;
}

function ringStage(note: ExpectedNote, leadMs: number, reduced: boolean): Stage {
  const end = leadMs / (leadMs + HIT_FLASH_MS);
  const keyframes: Keyframe[] = reduced
    ? [{ opacity: 0 }, { opacity: 1, offset: end }, { opacity: 0 }]
    : [
        { opacity: RING_START_OPACITY, transform: `scale(${RING_START_SCALE})` },
        { opacity: 1, transform: 'scale(1)', offset: end },
        { opacity: 0, transform: 'scale(1)' },
      ];
  return { startPerfMs: note.atPerfMs - leadMs, durationMs: leadMs + HIT_FLASH_MS, keyframes };
}

function flashStage(note: ExpectedNote): Stage {
  return { startPerfMs: note.atPerfMs, durationMs: HIT_FLASH_MS, keyframes: [{ opacity: 1 }, { opacity: 0 }] };
}

function holdStage(note: ExpectedNote): Stage | null {
  if (!note.holdMs) return null;
  return {
    startPerfMs: note.atPerfMs,
    durationMs: note.holdMs,
    keyframes: [
      { opacity: 1, transform: 'scaleX(1)' },
      { opacity: 1, transform: 'scaleX(0)' },
    ],
  };
}

function NoteCue({ note, leadMs }: Readonly<{ note: ExpectedNote; leadMs: number }>): JSX.Element {
  const ring = useRef<HTMLSpanElement>(null);
  const flash = useRef<HTMLSpanElement>(null);
  const hold = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const reduced = window.matchMedia(REDUCED_MOTION).matches;
    const holding = holdStage(note);
    const animations = [
      playAt(ring.current, ringStage(note, leadMs, reduced)),
      playAt(flash.current, flashStage(note)),
      holding ? playAt(hold.current, holding) : null,
    ];
    return () => {
      for (const animation of animations) animation?.cancel();
    };
  }, [note, leadMs]);
  return (
    <>
      <span ref={ring} className={styles.cue} data-note={note.index} data-at={note.atPerfMs} />
      <span ref={flash} className={styles.flash} />
      {note.holdMs ? <span ref={hold} className={styles.hold} /> : null}
    </>
  );
}

function lessonBpm(state: ReturnType<typeof useTutorial.getState>): number {
  return state.lesson ? (tutorialSong(state.lesson.songId)?.bpm ?? 0) : 0;
}

function JudgeFlash({ feedback }: Readonly<{ feedback: PadFeedback }>): JSX.Element {
  return <span className={styles.judgeFlash} data-kind={feedback.kind} />;
}

export function PadCues({ pad }: Readonly<{ pad: number }>): JSX.Element {
  const expected = useTutorial((state) => state.expected);
  const startPerfMs = useTutorial((state) => state.startPerfMs);
  const bpm = useTutorial(lessonBpm);
  const feedback = useTutorial((state) => state.feedback[pad]);
  const leadMs = RING_LEAD_BEATS * (bpm > 0 ? beatMs(bpm) : FALLBACK_BEAT_MS);
  const notes = useMemo(() => expected.filter((note) => note.pad === pad), [expected, pad]);
  return (
    <span className={styles.cues} data-testid={`composer-tutorial-cues-${pad}`}>
      {notes.map((note) => (
        <NoteCue key={`${startPerfMs}-${note.index}`} note={note} leadMs={leadMs} />
      ))}
      {feedback && <JudgeFlash key={feedback.seq} feedback={feedback} />}
    </span>
  );
}
