import type { ReactNode } from 'react';
import { IconButton } from '../host/button';
import { IconClose } from '../host/icons';
import { useSheetDiscard } from './sheet-discard';
import { IconKeep } from './SheetIcons';
import styles from './sheets-view.module.css';

type FrameProps = {
  readonly title: string;
  readonly testId: string;
  readonly onKeep: () => void;
  readonly children: ReactNode;
  readonly actions?: ReactNode;
};

export function SheetFrame({ title, testId, onKeep, children, actions }: Readonly<FrameProps>): JSX.Element {
  const discard = useSheetDiscard();
  const keep = (
    <>
      {discard && <IconButton icon={IconClose} label="Close without keeping the changes" testId={`${testId}-close`} onClick={discard} />}
      <IconButton icon={IconKeep} label="Keep" tone="accent" testId={`${testId}-keep`} onClick={onKeep} />
    </>
  );
  return (
    <section className={styles.sheet} data-testid={testId} aria-label={title}>
      <header className={styles.head}>
        <span className={styles.name} data-testid={`${testId}-name`}>
          {title}
        </span>
        <span className={styles.headActions}>
          {actions}
          {keep}
        </span>
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
