import { useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { LockMark } from '../../components/LockMark';
import { LockSpot } from '../../components/LockSpot';
import { LockWords } from '../../components/LockWords';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { cancelFilmExport, exportFilm, useFilmExport } from '../../cutting-room/export/export-film';
import { limitLine, rateNeedsPlan } from '../../cutting-room/export/film-limits';
import {
  DESKTOP_HEIGHT,
  FILM_HEIGHTS,
  type FilmHeight,
  type FilmRate,
  HEIGHT_WORDS,
  isFilmRate,
} from '../../cutting-room/export/film-size';
import { lengthMark, useGateMark } from '../../cutting-room/host/account';
import { editorHost } from '../../cutting-room/host/current';
import { IconClose } from '../../cutting-room/host/icons';
import { ShareCurrentButton } from '../../cutting-room/share/ShareButtons';
import { IconExport } from '../../cutting-room/ui/CuttingRoomIcons';
import { useAnimateMedia } from '../media/media-store';
import { FilmLimitNote } from '../project/FilmLimitNote';
import styles from './animate-export.module.css';
import { animateFilm, ensureEditorHost, linkCamera } from './animate-film';

const PERCENT = 100;
const RATES: readonly FilmRate[] = [30, 60];
const HFR_GATE = 'film-hfr-export';

function startRate(): FilmRate {
  const fps = useAnimateMedia.getState().fps;
  return fps !== undefined && isFilmRate(fps) ? fps : 30;
}

async function makeFilm(fps: FilmRate, height: FilmHeight): Promise<void> {
  useFilmExport.setState({ status: 'preparing', share: 0, message: null });
  try {
    await linkCamera();
    const { edit, takeById } = await animateFilm();
    useFilmExport.setState({ status: 'idle' });
    await exportFilm(edit, takeById, { height, fps });
  } catch (error) {
    useFilmExport.setState({
      status: 'failed',
      message: `The film was not made: ${(error as Error).message}`,
    });
  }
}

function Progress(): JSX.Element | null {
  const status = useFilmExport((state) => state.status);
  const share = useFilmExport((state) => state.share);
  const message = useFilmExport((state) => state.message);
  const fileName = useFilmExport((state) => state.fileName);
  const url = useFilmExport((state) => state.url);
  const silent = useFilmExport((state) => state.silent);
  const percent = Math.round(share * PERCENT);
  if (status === 'idle') return null;
  return (
    <div
      className={styles.progress}
      data-testid="animate-export-status"
      data-status={status}
      data-percent={String(percent)}
      data-silent={String(silent)}
    >
      {(status === 'preparing' || status === 'running') && (
        <div className={styles.row}>
          <progress className={styles.bar} max={PERCENT} value={percent} aria-label="Making the film" />
          <span>{status === 'preparing' ? 'Getting ready…' : `${percent}%`}</span>
          <IconButton icon={IconClose} label="Stop making the film" testId="animate-export-cancel" onClick={cancelFilmExport} />
        </div>
      )}
      {status === 'done' && url && fileName && (
        <div className={styles.row}>
          <span className={styles.words} role="status">
            {`Made ${fileName}.`}
            {silent ? ' This browser cannot put sound in a video file, so it was made without sound.' : ''}
          </span>
          <a className={styles.download} href={url} download={fileName} data-testid="animate-export-download">
            Download
          </a>
        </div>
      )}
      {status === 'failed' && (
        <span className={styles.error} role="alert" data-testid="animate-export-error">
          {message}
        </span>
      )}
    </div>
  );
}

export function AnimateExportPanel(): JSX.Element {
  ensureEditorHost();
  const account = editorHost().account;
  const rateLocked = account.useGateLocked(HFR_GATE);
  const limitSeconds = account.useFilmSecondsLimit();
  const rateMark = useGateMark(HFR_GATE);
  const lengthLock = lengthMark(limitSeconds);
  const [fps, setFps] = useState<FilmRate>(startRate);
  const [height, setHeight] = useState<FilmHeight>(DESKTOP_HEIGHT);
  const busy = useFilmExport((state) => state.status === 'running' || state.status === 'preparing');
  const chosen = rateLocked && rateNeedsPlan(fps) ? 30 : fps;
  const pick = (rate: FilmRate): void => {
    if (rateNeedsPlan(rate) && !account.passGate(HFR_GATE)) return;
    setFps(rate);
  };
  return (
    <div className={styles.panel} data-testid="animate-export-panel" data-fps={String(chosen)} data-limit-seconds={String(limitSeconds)}>
      <span className={styles.heading}>Export MP4</span>
      <ToggleRow testId="animate-export-fps">
        {RATES.map((rate) => {
          const chip = (
          <ToggleChip
            key={rate}
            pressed={chosen === rate}
            testId={`animate-export-fps-${rate}`}
            label={
              <>
                {`${rate} fps`}
                {rateLocked && rateNeedsPlan(rate) && <LockMark testId={`animate-export-fps-${rate}-lock`} />}
              </>
            }
            onClick={() => pick(rate)}
          />
          );
          return rateNeedsPlan(rate) ? (
            <LockSpot key={rate} mark={rateMark} testId={`animate-export-fps-${rate}-spot`}>
              {chip}
            </LockSpot>
          ) : (
            chip
          );
        })}
      </ToggleRow>
      <ToggleRow testId="animate-export-height">
        {FILM_HEIGHTS.map((each) => (
          <ToggleChip
            key={each}
            pressed={height === each}
            testId={`animate-export-height-${each}`}
            label={HEIGHT_WORDS[each]}
            onClick={() => setHeight(each)}
          />
        ))}
      </ToggleRow>
      <span className={styles.words} data-testid="animate-export-limit" data-locked={lengthLock.locked ? 'true' : undefined}>
        {limitLine(limitSeconds)}
        {lengthLock.locked && (
          <span className={styles.words} data-testid="animate-export-limit-lock">
            <LockMark testId="animate-export-limit-lock-mark" /> <LockWords mark={lengthLock} testId="animate-export-limit-lock" />
          </span>
        )}
      </span>
      <FilmLimitNote limitSeconds={limitSeconds} />
      <div className={styles.row}>
        <IconButton
          icon={IconExport}
          tone="accent"
          label="Make the MP4 with its sound"
          caption="Make"
          testId="animate-export-start"
          disabled={busy}
          onClick={() => void makeFilm(chosen, height)}
        />
        <ShareCurrentButton />
      </div>
      <Progress />
    </div>
  );
}
