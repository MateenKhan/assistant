import { IconButton } from '../../components/IconButton';
import { IconAdd } from '../../components/EditorIcons';
import { textKit, textParts } from './host-port';
import { PlacementRows } from './PlacementRows';
import styles from './text.module.css';
import { applyTextFilm, selectText } from './text-store';
import { useTextInput } from './use-text-input';

export default function OverlayOptions(): JSX.Element {
  const tools = useTextInput();
  const kit = textKit();
  const { OverlaysSheet } = textParts();
  const { input, selected, close } = tools;
  const picked = selected.kind === 'text' && kit.isOverlay(selected.piece) ? selected : null;
  const remove = (): void => {
    if (!picked) return;
    applyTextFilm(kit.deleteText(input.film, picked.itemId));
    selectText(null);
  };
  return (
    <div className={styles.panel} data-testid="animate-overlay-options" data-piece={picked?.itemId ?? ''}>
      {picked && (
        <div className={styles.addRow}>
          <IconButton icon={kit.icons.delete} label="Delete from the film" tone="danger" testId="animate-overlay-delete" onClick={remove} />
          <IconButton icon={IconAdd} label="Add another overlay" testId="animate-overlay-another" onClick={() => selectText(null)} />
        </div>
      )}
      <OverlaysSheet input={input} selected={picked ?? { kind: 'none' }} close={close} />
      {picked && <PlacementRows piece={picked.piece} />}
    </div>
  );
}
