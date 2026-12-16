import { type Placement, type TextPiece, textKit, textParts } from './host-port';
import styles from './text.module.css';
import { applyTextFilm, currentTextFilm } from './text-store';

export function PlacementRows({ piece }: Readonly<{ piece: TextPiece }>): JSX.Element {
  const { PlacementControls } = textParts();
  const place = (next: Placement): void => applyTextFilm(textKit().setTextPlacement(currentTextFilm(), piece.id, next));
  return (
    <div className={styles.tabBody} data-testid="animate-text-placement">
      <PlacementControls placement={piece.placement} onChange={place} />
    </div>
  );
}
