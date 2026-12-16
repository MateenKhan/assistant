import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './full-screen-layer.module.css';
import { layerTarget } from '../mount/editor-root';

export function FullScreenLayer({
  testId,
  cluster,
  children,
}: Readonly<{ testId: string; cluster: ReactNode; children: ReactNode }>): JSX.Element {
  return createPortal(
    <div className={styles.layer} data-testid={testId}>
      <div className={styles.stage}>{children}</div>
      {cluster}
    </div>,
    layerTarget(),
  );
}
