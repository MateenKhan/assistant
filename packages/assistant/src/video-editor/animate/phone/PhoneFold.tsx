import type { KeyboardEvent, PointerEvent } from 'react';
import { IconChevronUp } from '../../components/EditorIcons';
import { PlayPauseButton, playButtonState } from '../../components/PlayPauseButton';
import { togglePlay, useAnimate } from '../animate-store';
import styles from './animate-phone.module.css';

function pressed(action: () => void): (event: KeyboardEvent<HTMLElement>) => void {
  return (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    action();
  };
}

type GrabberProps = {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onFold: () => void;
};

export function FoldGrabber({ onPointerDown, onFold }: Readonly<GrabberProps>): JSX.Element {
  return (
    <div
      role="button"
      tabIndex={0}
      className={styles.foldGrabber}
      aria-label="Fold the timeline away to watch full screen"
      data-testid="animate-phone-fold"
      onPointerDown={onPointerDown}
      onKeyDown={pressed(onFold)}
    >
      <span className={styles.foldBar} aria-hidden="true" />
    </div>
  );
}

type PillProps = {
  readonly shown: boolean;
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onUnfold: () => void;
};

export function FoldPill({ shown, onPointerDown, onUnfold }: Readonly<PillProps>): JSX.Element {
  const playing = useAnimate((state) => state.playing);
  return (
    <div className={styles.pill} data-shown={shown ? 'true' : 'false'} data-testid="animate-phone-pill" aria-hidden={!shown}>
      <PlayPauseButton state={playButtonState(playing)} onPress={togglePlay} testId="animate-phone-pill-play" tooltip={false} />
      <span className={styles.pillDivider} aria-hidden="true" />
      <div
        role="button"
        tabIndex={shown ? 0 : -1}
        className={styles.pillOpen}
        aria-label="Open the full editor: timeline and tools"
        data-testid="animate-phone-unfold"
        onPointerDown={onPointerDown}
        onKeyDown={pressed(onUnfold)}
      >
        <IconChevronUp size={16} />
      </div>
    </div>
  );
}
