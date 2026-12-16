import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose, IconShare } from '../../components/EditorIcons';
import { saveFromTap } from './share-file';
import { useSaveNotice } from './save-notice-store';
import styles from './save-notice.module.css';

const FALLBACK_WORDS = 'Saved. Your phone will ask View or Download.';
const READY_WORDS = 'Ready to save';

export function SaveNotice(): JSX.Element | null {
  const pending = useSaveNotice((state) => state.pending);
  const fellBack = useSaveNotice((state) => state.fellBack);
  useEffect(() => useSaveNotice.getState().mountHost(), []);
  if (!pending && !fellBack) return null;
  if (!pending) {
    return (
      <div className={styles.saveNotice} data-testid="camera-save-notice" data-state="fallback" role="status">
        <span>{FALLBACK_WORDS}</span>
        <IconButton icon={IconClose} label="Dismiss" testId="camera-save-dismiss" hitPad onClick={() => useSaveNotice.getState().clear()} />
      </div>
    );
  }
  const save = () => {
    useSaveNotice.getState().clear();
    saveFromTap(pending.blob, pending.name, () => useSaveNotice.getState().markFellBack());
  };
  return (
    <div className={styles.saveNotice} data-testid="camera-save-notice" data-state="ready" data-name={pending.name} role="status">
      <span>{READY_WORDS}</span>
      <IconButton icon={IconShare} label="Save or share" testId="camera-save-share" hitPad tone="accent" onClick={save} />
      <IconButton icon={IconClose} label="Dismiss" testId="camera-save-dismiss" hitPad onClick={() => useSaveNotice.getState().clear()} />
    </div>
  );
}
