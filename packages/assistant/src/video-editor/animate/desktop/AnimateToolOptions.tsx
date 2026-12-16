import { Suspense } from 'react';
import { hueStyle } from '../../components/icon-hue';
import styles from '../animate-view.module.css';
import { useAnimate } from '../animate-store';
import { clipInspector } from '../animate-surface';
import type { AnimateToolRow } from '../tools/animate-tool-row';
import { DragCards } from './DragCards';

export function AnimateToolOptions({ row }: Readonly<{ row: AnimateToolRow | undefined }>): JSX.Element {
  const pick = useAnimate((state) => state.pick);
  const Inspector = clipInspector();
  if (pick && Inspector) {
    return (
      <div className={styles.deskOptions} data-testid="animate-options" data-showing="clip">
        <Suspense fallback={null}>
          <Inspector />
        </Suspense>
      </div>
    );
  }
  const Options = row?.options;
  return (
    <div
      className={styles.deskOptions}
      data-testid="animate-options"
      data-showing={row?.id ?? ''}
      role="region"
      aria-label={row?.label}
      style={row && hueStyle(row.tone)}
    >
      {Options && (
        <Suspense fallback={null}>
          <Options />
        </Suspense>
      )}
      {row?.draggables && <DragCards items={row.draggables()} />}
    </div>
  );
}
