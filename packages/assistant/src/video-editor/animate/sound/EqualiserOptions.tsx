import { useSheetClose } from '../../components/sheet-close';
import { usePhoneLayout } from '../../components/tree/coarse-pointer';
import rows from '../rows/audio-rows.module.css';
import { EqualiserFullScreen } from './EqualiserFullScreen';
import { EqualiserPanel, FLAT_SOUND } from './EqualiserPanel';
import screen from './equaliser-screen.module.css';
import { pieceEqualiser, pieceId, pieceName, setPieceEqualiser, usePickedSoundPiece, useSelectedSoundPiece } from './selected-piece';

function EqualiserInPane(): JSX.Element {
  const picked = usePickedSoundPiece();
  const piece = picked?.kind.features.equaliser ? picked : null;
  if (!piece)
    return (
      <div className={rows.panel} data-testid="animate-equaliser-options">
        <span className={rows.note}>Add music with the Audio tool, then shape its sound here.</span>
      </div>
    );
  return (
    <div className={screen.inPane}>
      <EqualiserPanel
        key={pieceId(piece)}
        id={pieceId(piece)}
        name={pieceName(piece)}
        equaliser={pieceEqualiser(piece) ?? FLAT_SOUND}
        onChange={(next) => setPieceEqualiser(piece, next)}
      />
    </div>
  );
}

export default function EqualiserOptions(): JSX.Element {
  const phone = usePhoneLayout();
  const close = useSheetClose();
  const selected = useSelectedSoundPiece();
  const piece = selected?.kind.features.equaliser ? selected : null;
  if (phone && close && piece) return <EqualiserFullScreen piece={piece} onBack={close} />;
  return <EqualiserInPane />;
}
