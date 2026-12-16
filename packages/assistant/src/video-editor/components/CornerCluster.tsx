import type { ReactNode } from 'react';
import styles from './full-screen-layer.module.css';
import { IconButton } from './IconButton';
import { IconChevronDown, IconChevronUp } from './EditorIcons';

export function CornerCluster({
  testIdPrefix,
  folded,
  onFold,
  children,
}: Readonly<{ testIdPrefix: string; folded: boolean; onFold: () => void; children: ReactNode }>): JSX.Element {
  return (
    <div className={styles.cluster} data-folded={folded ? 'true' : 'false'} data-testid={`${testIdPrefix}-cluster`}>
      {!folded && children}
      <IconButton
        icon={folded ? IconChevronDown : IconChevronUp}
        label={folded ? 'Show the controls' : 'Fold the controls into the corner'}
        testId={`${testIdPrefix}-fold`}
        pressed={folded}
        onClick={onFold}
      />
    </div>
  );
}
