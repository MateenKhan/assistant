import type { ComponentType } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconArrowRight, type IconProps, IconRetry, IconStopRecording } from '../../components/EditorIcons';
import { IconSpeak } from '../../components/PanelIcons';
import composerStyles from './composer.module.css';
import { IconCrown, IconFaceNeutral, IconFaceSad, IconThumbsUp } from './InstrumentIcons';
import styles from './tutorial.module.css';
import { listenAgain, retryLesson, skipListen, stopLesson } from './tutorial-run';
import { type FeedbackKind, percentOf, type Rank, rankOf } from './tutorial-score';
import { tutorialSong } from './tutorial-songs';
import { type Notice, type TutorialPhase, useTutorial } from './tutorial-store';

const STRIP_ICON_PX = 20;

export const RANK_ICON: Readonly<Record<Rank, ComponentType<IconProps>>> = {
  king: IconCrown,
  good: IconThumbsUp,
  poor: IconFaceNeutral,
  bad: IconFaceSad,
};

const PHASE_WORD: Readonly<Record<TutorialPhase, string>> = {
  idle: '',
  listen: 'Listen',
  count: 'Your turn',
  playing: 'Your turn',
  done: '',
};

function msOff(notice: Notice): number {
  return Math.round(Math.abs(notice.errorMs ?? 0));
}

const NOTICE_WORD: Readonly<Record<FeedbackKind, (notice: Notice) => string>> = {
  perfect: () => 'Perfect',
  early: (notice) => `Early by ${msOff(notice)} ms`,
  late: (notice) => `Late by ${msOff(notice)} ms`,
  missed: () => 'Missed',
  wrong: () => 'Wrong pad',
};

export type PadNamer = (pad: number) => string;

function lessonTitle(state: ReturnType<typeof useTutorial.getState>): string {
  const song = state.lesson ? tutorialSong(state.lesson.songId) : null;
  const part = song && state.lesson ? song.parts[state.lesson.partIndex] : undefined;
  return song && part ? `${song.name}: ${part.name}` : '';
}

function livePercent(state: ReturnType<typeof useTutorial.getState>): number | null {
  const attempts = state.judged + state.wrong;
  return attempts === 0 ? null : percentOf(state.scoreSum / attempts);
}

function LiveScore(): JSX.Element {
  const percent = useTutorial(livePercent);
  const streak = useTutorial((state) => state.streak);
  const rank = percent === null ? null : rankOf(percent);
  const RankIcon = rank ? RANK_ICON[rank] : null;
  return (
    <>
      <span className={styles.stripPercent} data-testid="composer-tutorial-live-percent" data-rank={rank ?? undefined}>
        {RankIcon && <RankIcon size={STRIP_ICON_PX} className={styles.bestIcon} data-rank={rank ?? undefined} />}
        {percent === null ? '–' : `${percent}%`}
      </span>
      <span className={styles.stripStreak} data-testid="composer-tutorial-streak" aria-label={`Streak ${streak}`}>
        {`×${streak}`}
      </span>
    </>
  );
}

function Notices({ padName }: Readonly<{ padName: PadNamer }>): JSX.Element {
  const newest = useTutorial((state) => state.notices[0]);
  return (
    <ol className={styles.notices} data-testid="composer-tutorial-notices" aria-live="polite">
      {newest && (
        <li
          key={newest.seq}
          className={styles.notice}
          data-kind={newest.kind}
          data-testid="composer-tutorial-notice"
          aria-label={`${padName(newest.pad)}: ${NOTICE_WORD[newest.kind](newest)}`}
        >
          {NOTICE_WORD[newest.kind](newest)}
        </li>
      )}
    </ol>
  );
}

export function LessonStrip({ padName }: Readonly<{ padName: PadNamer }>): JSX.Element {
  const title = useTutorial(lessonTitle);
  const phase = useTutorial((state) => state.phase);
  const countLeft = useTutorial((state) => state.countLeft);
  const judged = useTutorial((state) => state.judged);
  const total = useTutorial((state) => state.expected.length);
  const listening = phase === 'listen';
  const share = !listening && total > 0 ? Math.min(1, judged / total) : 0;
  return (
    <>
      {phase === 'count' && countLeft > 0 && (
        <p className={composerStyles.countIn} role="status" data-testid="composer-tutorial-count">
          <span className={composerStyles.countHeading}>Your turn</span>
          <span className={composerStyles.countNumber}>{countLeft}</span>
        </p>
      )}
      <div className={styles.strip} data-testid="composer-tutorial-status" data-phase={phase}>
        <div className={styles.stripRow}>
          <span className={styles.lessonName}>{title}</span>
          <span className={styles.stripPhase} data-testid="composer-tutorial-phase">
            {PHASE_WORD[phase]}
          </span>
          {!listening && <LiveScore />}
          {!listening && <span className={styles.lessonCount} data-testid="composer-tutorial-progress">{`${judged} of ${total}`}</span>}
          <span className={styles.stripActions}>
            {listening && (
              <IconButton
                icon={IconArrowRight}
                label="Skip to my turn"
                testId="composer-tutorial-skip-listen"
                tooltip={false}
                hitPad
                onClick={skipListen}
              />
            )}
            {!listening && (
              <IconButton
                icon={IconSpeak}
                label="Listen to the part again"
                testId="composer-tutorial-listen-again"
                tooltip={false}
                hitPad
                onClick={listenAgain}
              />
            )}
            <IconButton
              icon={IconRetry}
              label="Start this lesson again"
              testId="composer-tutorial-restart"
              tooltip={false}
              hitPad
              onClick={retryLesson}
            />
            <IconButton
              icon={IconStopRecording}
              label="Stop the lesson"
              testId="composer-tutorial-stop"
              tooltip={false}
              hitPad
              onClick={stopLesson}
            />
          </span>
          <span className={styles.progress} aria-hidden="true">
            <span className={styles.progressFill} style={{ transform: `scaleX(${share})` }} />
          </span>
        </div>
        <Notices padName={padName} />
      </div>
    </>
  );
}
