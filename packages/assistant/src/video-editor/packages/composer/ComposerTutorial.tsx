import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconArrowRight, IconClose, IconList, IconRetry, IconShare, IconTick } from '../../components/EditorIcons';
import { PlayPauseButton, playButtonState } from '../../components/PlayPauseButton';
import { IconSpeak } from '../../components/PanelIcons';
import { composerHost } from './host-port';
import { useComposerHost } from './host-scope';
import { instrumentIcon } from './InstrumentIcons';
import { familyColour, instrumentRow } from './instruments';
import { LessonStrip, type PadNamer, RANK_ICON } from './TutorialStrip';
import styles from './tutorial.module.css';
import { closeTutorial, listenAgain, nextLesson, retryLesson, startLesson, stopLesson } from './tutorial-run';
import { type Rank, type Result, rankOf } from './tutorial-score';
import { TUTORIAL_SONGS, type TutorialPart, type TutorialSong, tutorialSong } from './tutorial-songs';
import { lessonKey, lessonRunning, openTutorial, tutorialShowing, useTutorial } from './tutorial-store';

const BEST_ICON_PX = 12;

const RANK_WORD: Readonly<Record<Rank, string>> = { king: 'King', good: 'Good', poor: 'Poor', bad: 'Bad' };

function useFocusOnShow<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}

const COPIED_MARK_MS = 2000;

function ShareButton(): JSX.Element | null {
  const share = useComposerHost().shareTutorial;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), COPIED_MARK_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!share) return null;
  return (
    <IconButton
      icon={copied ? IconTick : IconShare}
      label={copied ? 'Link copied' : 'Share the tutorial'}
      testId="composer-tutorial-share"
      tooltip={false}
      hitPad
      onClick={() => void share().then((outcome) => setCopied(outcome === 'copied'))}
    />
  );
}

function watchPlaying(changed: () => void): () => void {
  return composerHost().transport?.subscribe(changed) ?? (() => undefined);
}

function hostPlaying(): boolean {
  return composerHost().transport?.now().playing ?? false;
}

function TakePlayButton(): JSX.Element | null {
  const toggle = composerHost().togglePlay;
  const playing = useSyncExternalStore(watchPlaying, hostPlaying);
  if (!toggle) return null;
  return (
    <PlayPauseButton
      state={playButtonState(playing)}
      onPress={toggle}
      testId="composer-tutorial-play"
      playLabel="Play what I played"
      tooltip={false}
    />
  );
}

function CloseButton(): JSX.Element {
  return (
    <IconButton
      icon={IconClose}
      label="Close the tutorial"
      testId="composer-tutorial-close"
      tooltip={false}
      hitPad
      onClick={closeTutorial}
    />
  );
}

function PartChoice({ song, part, partIndex }: Readonly<{ song: TutorialSong; part: TutorialPart; partIndex: number }>): JSX.Element {
  const best = useTutorial((state) => state.best[lessonKey(song.id, partIndex)]);
  const Icon = instrumentIcon(part.instrument);
  const colour = familyColour(instrumentRow(part.instrument));
  const BestIcon = best === undefined ? null : RANK_ICON[rankOf(best)];
  return (
    <li className={styles.part}>
      <IconButton
        icon={(props) => <Icon {...props} style={{ color: colour }} />}
        label={`${song.name}: ${part.name}`}
        caption={part.name}
        testId={`composer-tutorial-lesson-${song.id}-${partIndex}`}
        tooltip={false}
        hitPad
        onClick={() => startLesson(song.id, partIndex)}
      />
      {best !== undefined && BestIcon && (
        <span className={styles.best} data-testid={`composer-tutorial-best-${song.id}-${partIndex}`}>
          <BestIcon size={BEST_ICON_PX} className={styles.bestIcon} data-rank={rankOf(best)} />
          {`${best}%`}
        </span>
      )}
    </li>
  );
}

function TutorialPicker(): JSX.Element {
  const ref = useFocusOnShow<HTMLElement>();
  return (
    <section ref={ref} className={styles.panel} data-testid="composer-tutorial-picker" aria-label="Tutorial songs" tabIndex={-1}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Play along</h2>
        <div className={styles.headActions}>
          <ShareButton />
          <CloseButton />
        </div>
      </div>
      <div className={styles.songs}>
        {TUTORIAL_SONGS.map((song) => (
          <div key={song.id} className={styles.song} data-testid={`composer-tutorial-song-${song.id}`}>
            <div className={styles.songHead}>
              <h3 className={styles.songName}>{song.name}</h3>
              <span className={styles.tempo}>{`${song.bpm} bpm`}</span>
            </div>
            <ul className={styles.parts}>
              {song.parts.map((part, partIndex) => (
                <PartChoice key={part.name} song={song} part={part} partIndex={partIndex} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function countsLine(result: Result): string {
  const counts = `Perfect ${result.perfect} · Early ${result.early} · Late ${result.late} · Missed ${result.missed} · Wrong ${result.wrong}`;
  return result.meanErrorMs === null ? counts : `${counts} · ${Math.round(result.meanErrorMs)} ms off on average`;
}

function backToSongs(): void {
  stopLesson();
  openTutorial();
}

function hasNextPart(songId: string, partIndex: number): boolean {
  const song = tutorialSong(songId);
  return song !== null && partIndex + 1 < song.parts.length;
}

function TutorialResult({ result }: Readonly<{ result: Result }>): JSX.Element {
  const lesson = useTutorial((state) => state.lesson);
  const newBest = useTutorial((state) => state.newBest);
  const ref = useFocusOnShow<HTMLElement>();
  const RankIcon = RANK_ICON[result.rank];
  return (
    <section ref={ref} className={styles.panel} data-testid="composer-tutorial-result" aria-label="Lesson result" tabIndex={-1}>
      <div className={styles.resultBody}>
        <RankIcon className={styles.rankIcon} data-rank={result.rank} data-testid="composer-tutorial-rank-icon" />
        <div className={styles.percentRow}>
          <span className={styles.percent} data-testid="composer-tutorial-percent">{`${result.percent}%`}</span>
          {newBest && (
            <span className={styles.newBest} data-testid="composer-tutorial-new-best">
              New best
            </span>
          )}
        </div>
        <span className={styles.rankWord} data-testid="composer-tutorial-rank">
          {RANK_WORD[result.rank]}
        </span>
        <p className={styles.counts} data-testid="composer-tutorial-counts">
          {countsLine(result)}
        </p>
        <div className={styles.actions}>
          <TakePlayButton />
          <IconButton icon={IconRetry} label="Try again" testId="composer-tutorial-retry" tooltip={false} hitPad onClick={retryLesson} />
          {lesson && (
            <IconButton
              icon={IconSpeak}
              label="Listen to the part again"
              testId="composer-tutorial-listen-again"
              tooltip={false}
              hitPad
              onClick={listenAgain}
            />
          )}
          {lesson && hasNextPart(lesson.songId, lesson.partIndex) && (
            <IconButton
              icon={IconArrowRight}
              label="Next instrument"
              testId="composer-tutorial-next"
              tooltip={false}
              hitPad
              onClick={() => void nextLesson()}
            />
          )}
          <IconButton icon={IconList} label="Songs" testId="composer-tutorial-songs" tooltip={false} hitPad onClick={backToSongs} />
          <CloseButton />
        </div>
      </div>
    </section>
  );
}

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

function useEscapeCloses(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || typing(event.target) || !tutorialShowing()) return;
      event.preventDefault();
      if (lessonRunning()) stopLesson();
      else closeTutorial();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function ComposerTutorial({ padName }: Readonly<{ padName: PadNamer }>): JSX.Element | null {
  const phase = useTutorial((state) => state.phase);
  const picking = useTutorial((state) => state.picking);
  const result = useTutorial((state) => state.result);
  useEscapeCloses();
  if (phase === 'listen' || phase === 'count' || phase === 'playing') return <LessonStrip padName={padName} />;
  if (phase === 'done' && result) return <TutorialResult result={result} />;
  return picking ? <TutorialPicker /> : null;
}
