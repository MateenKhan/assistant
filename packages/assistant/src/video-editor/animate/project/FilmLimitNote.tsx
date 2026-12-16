import { filmTooLong, tooLongMessage } from '../../cutting-room/export/film-limits';
import { LockWords } from '../../components/LockWords';
import { lengthMark, PAID_FILM_SECONDS } from '../../cutting-room/host/account';
import { useAnimate } from '../animate-store';
import { audioClipsEndMs, useAnimateAudio } from '../rows/audio-store';
import { clipsEndMs, useVideoClips } from '../video-clips';
import styles from './project-rows.module.css';

export function FilmLimitNote({ limitSeconds }: Readonly<{ limitSeconds: number }>): JSX.Element | null {
  const cameraMs = useAnimate((state) => state.lengthMs);
  const videoMs = useVideoClips((state) => clipsEndMs(state.clips));
  const audioMs = useAnimateAudio((state) => audioClipsEndMs(state.clips));
  const lengthMs = Math.max(cameraMs, videoMs, audioMs);
  if (!filmTooLong(lengthMs, limitSeconds)) return null;
  const lock = lengthMark(limitSeconds);
  return (
    <span className={styles.limit} role="alert" data-testid="animate-export-too-long">
      {tooLongMessage(lengthMs, limitSeconds, PAID_FILM_SECONDS)}
      {lock.locked && (
        <>
          {' '}
          <LockWords mark={lock} testId="animate-export-too-long-lock" />
        </>
      )}
    </span>
  );
}
