import { useEffect, useSyncExternalStore } from 'react';
import { type SavingItem, savingHost, savingParts } from './host-port';
import styles from './saving.module.css';
import { pressCloud } from './uploads';

const MARK_PX = 12;
const PILL_ICON_PX = 18;

type Props = { readonly item: SavingItem; readonly onClose: () => void };

function useAllowed(): boolean {
  const host = savingHost();
  return useSyncExternalStore(host.watchEntitlement, () => host.entitlement().allowed);
}

export default function SaveChooser({ item, onClose }: Readonly<Props>): JSX.Element {
  const host = savingHost();
  const { IconButton, icons } = savingParts();
  const allowed = useAllowed();
  useEffect(() => {
    host.refreshEntitlement();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [host, onClose]);
  const Mark = allowed ? icons.crown : icons.lock;
  const onDevice = (): void => {
    onClose();
    void host.saveToDevice(item).catch((error: unknown) => host.notice(error instanceof Error ? error.message : String(error)));
  };
  const onCloud = (): void => {
    onClose();
    pressCloud(item, host);
  };
  return (
    <div className={styles.chooser} role="dialog" aria-label="Save to" data-testid="saving-chooser">
      <button type="button" className={styles.pill} data-testid="saving-device" aria-label="Save on this device" onClick={onDevice}>
        <icons.device size={PILL_ICON_PX} />
        <span>Device</span>
      </button>
      <button
        type="button"
        className={styles.pill}
        data-testid="saving-cloud"
        data-mark={allowed ? 'crown' : 'lock'}
        aria-label={allowed ? 'Save online' : 'Saving online needs a plan'}
        onClick={onCloud}
      >
        <icons.cloud size={PILL_ICON_PX} />
        <span>Cloud</span>
        <span className={styles.mark} data-testid="saving-cloud-mark">
          <Mark size={MARK_PX} />
        </span>
      </button>
      <IconButton icon={icons.close} label="Close" testId="saving-chooser-close" onClick={onClose} />
    </div>
  );
}
