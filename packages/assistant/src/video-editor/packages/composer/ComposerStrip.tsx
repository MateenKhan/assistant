import { IconButton } from '../../components/IconButton';
import { IconClose, IconPlus } from '../../components/EditorIcons';
import styles from './composer-strip.module.css';
import composerStyles from './composer.module.css';
import { PADS_PER_INSTRUMENT } from './composer-model';
import { useComposer } from './composer-store';
import { pickFavourites, setFavouriting, showPads, useComposerUi } from './composer-ui';
import { favouriteCount } from './favourites';
import { FAVOURITES_INSTRUMENT } from './instruments';
import { ClickToggle, CountInToggle, FavouriteToggle, TapTempoButton, TempoField, useHeardTempo } from './QuickControls';

function closeFavouritePicking(): void {
  setFavouriting(false);
  showPads(FAVOURITES_INSTRUMENT);
}

function FavouriteStatus({ onFavourites }: Readonly<{ onFavourites: boolean }>): JSX.Element {
  const count = useComposer((state) => favouriteCount(state.favourites));
  const full = useComposerUi((state) => state.favouritesFullNotice);
  const tally = `${count} of ${PADS_PER_INSTRUMENT}`;
  return (
    <>
      <p className={styles.status} role="status" data-testid={full ? 'composer-favourite-notice' : 'composer-favourite-status'}>
        {full
          ? `Favourites are full: ${tally}. Take one off first.`
          : onFavourites
            ? 'Pick an instrument, then tap its pads'
            : `Favourites: ${tally}`}
      </p>
      <IconButton
        icon={IconClose}
        label="Close favourite selection"
        testId="composer-favourite-done"
        tooltip={false}
        onClick={closeFavouritePicking}
      />
    </>
  );
}

function RecordingStatus(): JSX.Element {
  return (
    <p className={styles.status} role="status" data-testid="composer-recording-status">
      <span className={composerStyles.recordingDot} />
      Recording
    </p>
  );
}

function AddFavourites(): JSX.Element | null {
  const count = useComposer((state) => favouriteCount(state.favourites));
  if (count === 0 || count >= PADS_PER_INSTRUMENT) return null;
  return (
    <IconButton icon={IconPlus} label="Add favourite sounds" testId="composer-favourite-add" tooltip={false} onClick={pickFavourites} />
  );
}

function StripEnd(): JSX.Element {
  const favouriting = useComposerUi((state) => state.favouriting);
  const recording = useComposerUi((state) => state.phase === 'recording');
  const idle = useComposerUi((state) => state.phase === 'idle');
  const onFavourites = useComposerUi((state) => state.instrument === FAVOURITES_INSTRUMENT);
  if (favouriting) return <FavouriteStatus onFavourites={onFavourites} />;
  if (recording) return <RecordingStatus />;
  return (
    <>
      {onFavourites && idle && <AddFavourites />}
      <ClickToggle testId="composer-strip-click" />
      <CountInToggle testId="composer-strip-count-in" />
      <FavouriteToggle testId="composer-strip-favourite" />
    </>
  );
}

export function ComposerStrip(): JSX.Element {
  const tempo = useHeardTempo();
  const cluster = useComposerUi((state) => (state.fullScreen ? (state.fullScreenFolded ? 'folded' : 'open') : 'none'));
  return (
    <div className={styles.strip} data-testid="composer-strip" data-cluster={cluster}>
      <div className={styles.row} role="toolbar" aria-label="Tempo and recording">
        <div className={styles.tempo} data-testid="composer-strip-tempo">
          <TempoField testId="composer-strip-tempo" tempo={tempo} />
        </div>
        <span className={styles.tap}>
          <TapTempoButton testId="composer-strip-tap" tempo={tempo} />
        </span>
        <div className={styles.end}>
          <StripEnd />
        </div>
      </div>
    </div>
  );
}
