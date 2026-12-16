import type { ReactNode } from 'react';
import { IconMusicMaker } from '../components/EditorIcons';
import { IconButton } from '../components/IconButton';
import { LockMark } from '../components/LockMark';
import { LockSpot } from '../components/LockSpot';
import { LockWords } from '../components/LockWords';
import { pressGate, withLockWords } from '../components/PaidBadge';
import { useGateMark } from '../cutting-room/host/account';
import type { EditorGateId } from '../cutting-room/host/contract';
import styles from './standalone-composer.module.css';

export const COMPOSER_GATE: EditorGateId = 'film-music-maker';
export const COMPOSER_LOCKED_ID = 'composer-pads-locked';
const PAD_WORDS = 'Groove pad';

export function useComposerLocked(): boolean {
  return useGateMark(COMPOSER_GATE).locked;
}

export function ComposerGate({ children }: Readonly<{ children: ReactNode }>): JSX.Element {
  const mark = useGateMark(COMPOSER_GATE);
  if (!mark.locked) return <>{children}</>;
  return (
    <div className={styles.locked} data-testid={COMPOSER_LOCKED_ID}>
      <LockSpot mark={mark} testId={`${COMPOSER_LOCKED_ID}-spot`}>
        <IconButton
          icon={IconMusicMaker}
          label={withLockWords(PAD_WORDS, mark)}
          caption={PAD_WORDS}
          testId={`${COMPOSER_LOCKED_ID}-open`}
          disabled
          explainOnPress
          tooltip={false}
          locked
          onClick={() => pressGate(COMPOSER_GATE, () => undefined)}
        />
      </LockSpot>
      <p className={styles.lockedWords} data-testid={`${COMPOSER_LOCKED_ID}-words`}>
        <LockMark className={styles.lockedMark} /> <LockWords mark={mark} testId={`${COMPOSER_LOCKED_ID}-words`} />
      </p>
    </div>
  );
}
