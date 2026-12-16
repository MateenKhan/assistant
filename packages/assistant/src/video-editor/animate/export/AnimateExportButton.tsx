import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconExport } from '../../cutting-room/ui/CuttingRoomIcons';
import styles from './animate-export.module.css';

const AnimateExportPanel = lazy(() =>
  import('./AnimateExportPanel').then((module) => ({
    default: module.AnimateExportPanel,
  })),
);

export function AnimateExportButton(): JSX.Element {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (event: PointerEvent): void => {
      if (anchor.current && !anchor.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className={styles.anchor} ref={anchor}>
      <IconButton
        icon={IconExport}
        tone="accent"
        label="Export the film as an MP4, or share it"
        caption="Export"
        pressed={open}
        testId="animate-export"
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div className={styles.pop} role="dialog" aria-label="Export">
          <Suspense fallback={null}>
            <AnimateExportPanel />
          </Suspense>
        </div>
      )}
    </div>
  );
}
