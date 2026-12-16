import { useState } from 'react';
import { CornerCluster } from '../../components/CornerCluster';
import { FullScreenLayer } from '../../components/FullScreenLayer';
import { IconButton } from '../../components/IconButton';
import { IconChevronLeft } from '../../components/EditorIcons';
import { PlayPauseButton, playButtonState } from '../../components/PlayPauseButton';
import { seekAnimate, togglePlay, useAnimate } from '../animate-store';
import { EqualiserPanel, FLAT_SOUND } from './EqualiserPanel';
import { EqualiserStrip } from './EqualiserStrip';
import styles from './equaliser-screen.module.css';
import { type PieceSpan, pieceEqualiser, pieceId, pieceName, pieceSpan, type SoundPiece, setPieceEqualiser } from './selected-piece';

function playFromLine(span: PieceSpan): void {
  const { playing, playMs } = useAnimate.getState();
  if (!playing && (playMs < span.startMs || playMs >= span.startMs + span.lengthMs)) seekAnimate(span.startMs);
  togglePlay();
}

function stopAndLeave(onBack: () => void): void {
  if (useAnimate.getState().playing) togglePlay();
  onBack();
}

export function EqualiserFullScreen({ piece, onBack }: Readonly<{ piece: SoundPiece; onBack: () => void }>): JSX.Element {
  const [folded, setFolded] = useState(false);
  const playing = useAnimate((state) => state.playing);
  const cluster = (
    <CornerCluster testIdPrefix="animate-equaliser-full" folded={folded} onFold={() => setFolded(!folded)}>
      <IconButton
        icon={IconChevronLeft}
        label="Back to the normal screen"
        testId="animate-equaliser-full-back"
        onClick={() => stopAndLeave(onBack)}
      />
      <PlayPauseButton
        state={playButtonState(playing)}
        playLabel="Play the picked sound from the play line"
        testId="animate-equaliser-full-play"
        pressed={playing}
        onPress={() => playFromLine(pieceSpan(piece))}
      />
    </CornerCluster>
  );
  return (
    <FullScreenLayer testId="animate-equaliser-full" cluster={cluster}>
      <div className={styles.screen}>
        <div className={styles.body}>
          <EqualiserPanel
            key={pieceId(piece)}
            id={pieceId(piece)}
            name={pieceName(piece)}
            equaliser={pieceEqualiser(piece) ?? FLAT_SOUND}
            onChange={(next) => setPieceEqualiser(piece, next)}
          />
        </div>
        <EqualiserStrip piece={piece} />
      </div>
    </FullScreenLayer>
  );
}
