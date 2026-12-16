import { useMemo } from 'react';
import { setTextContent } from '../model/text-items';
import type { Edit } from '../model/timeline';
import { SheetFrame } from '../sheets/SheetFrame';
import { FontList, SwatchRow } from '../sheets/TextControls';
import styles from '../sheets/sheets-view.module.css';
import { FIRST_FONT, fontRow } from '../text/font-catalogue';
import type { TextItem } from '../text/text-item';
import type { SheetProps } from '../tools/SoundSheets';
import { applyOnce } from '../tools/tool-input';
import { OVERLAY_ACCENT } from './overlay-fields';
import type { OverlayPaint } from './overlay-paint';
import { isOverlay, OVERLAY_FONT_ID, OVERLAY_INK, withOverlayAccent, withOverlayAt, withOverlayKind, type OverlayPiece } from './overlay-piece';
import { OVERLAY_ROWS, type OverlayRow } from './overlay-rows';
import { OverlayTile } from './OverlayTile';

type TilesProps = { readonly chosenId: string | null; readonly accent: string; readonly onChoose: (row: OverlayRow) => void };

function OverlayTiles({ chosenId, accent, onChoose }: Readonly<TilesProps>): JSX.Element {
  const family = (fontRow(OVERLAY_FONT_ID) ?? FIRST_FONT).family;
  const paints = useMemo(() => OVERLAY_ROWS.map((row): OverlayPaint => ({ words: row.sampleWords, ink: OVERLAY_INK, accent, family })), [accent, family]);
  return (
    <div className={styles.tiles} role="group" aria-label="Overlays" data-testid="cutting-overlay-tiles">
      {OVERLAY_ROWS.map((row, index) => (
        <OverlayTile key={row.id} row={row} paint={paints[index]} testId={`cutting-overlay-tile-${row.id}`} chosen={row.id === chosenId} onChoose={() => onChoose(row)} />
      ))}
    </div>
  );
}

type EditProps = SheetProps & { readonly piece: OverlayPiece };

function OverlayEditSheet({ input, piece }: Readonly<EditProps>): JSX.Element {
  const itemId = piece.id;
  const content = piece.content;
  const change = (next: Edit) => input.onChange(next);
  const words = (patch: Partial<TextItem>) => setTextContent(input.film, itemId, { ...content, ...patch });
  return (
    <SheetFrame title="Overlay" testId="cutting-overlay-sheet" onKeep={input.onDone}>
      <textarea
        className={styles.words}
        data-testid="cutting-overlay-words"
        aria-label="Words"
        rows={2}
        value={content.words}
        onChange={(event) => change(words({ words: event.target.value }))}
        onBlur={input.onDone}
      />
      <OverlayTiles chosenId={piece.overlay.kindId} accent={piece.overlay.accent} onChoose={(row) => applyOnce(input, withOverlayKind(input.film, itemId, row))} />
      <span className={styles.label}>Colour</span>
      <SwatchRow label="Colour" testId="cutting-overlay-accent" value={piece.overlay.accent} onPick={(accent) => applyOnce(input, withOverlayAccent(input.film, itemId, accent))} />
      <span className={styles.label}>Words colour</span>
      <SwatchRow label="Words colour" testId="cutting-overlay-colour" value={content.colour} onPick={(colour) => applyOnce(input, words({ colour }))} />
      <FontList testId="cutting-overlay-fonts" value={content.fontId} onPick={(fontId) => applyOnce(input, words({ fontId }))} />
    </SheetFrame>
  );
}

export function OverlaysSheet(props: Readonly<SheetProps>): JSX.Element {
  const { input, selected } = props;
  if (selected.kind === 'text' && isOverlay(selected.piece)) return <OverlayEditSheet {...props} piece={selected.piece} />;
  const add = (row: OverlayRow) => {
    const pieceId = input.newId();
    const next = withOverlayAt(input.film, input.playMs, row, pieceId, input.newId());
    if (next === input.film) return;
    applyOnce(input, next);
    input.onSelect({ kind: 'text', itemId: pieceId });
  };
  return (
    <SheetFrame title="Overlays" testId="cutting-overlays-sheet" onKeep={input.onDone}>
      <OverlayTiles chosenId={null} accent={OVERLAY_ACCENT} onChoose={add} />
    </SheetFrame>
  );
}
