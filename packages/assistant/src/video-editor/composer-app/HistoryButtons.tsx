import styles from '../animate/animate-view.module.css';
import { redoAnimate, undoAnimate } from '../animate/animate-history';
import { IconButton } from '../components/IconButton';
import { IconRedo, IconUndo } from '../components/PanelIcons';
import { usePhoneLayout } from '../components/tree/coarse-pointer';

export function HistoryButtons(): JSX.Element | null {
  if (usePhoneLayout()) return null;
  return (
    <div className={styles.toolGroup} data-testid="composer-history">
      <IconButton icon={IconUndo} label="Undo (Ctrl+Z)" testId="composer-undo" side="top" onClick={undoAnimate} />
      <IconButton icon={IconRedo} label="Redo (Ctrl+Shift+Z)" testId="composer-redo" side="top" onClick={redoAnimate} />
    </div>
  );
}
