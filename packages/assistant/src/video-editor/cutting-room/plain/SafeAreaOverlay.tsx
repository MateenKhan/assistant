import { useSafePreview } from './safe-preview';
import styles from './plain-view.module.css';

const PERCENT = 100;

function percent(share: number): string {
  return `${share * PERCENT}%`;
}

export function SafeAreaOverlay(): JSX.Element | null {
  const safe = useSafePreview((state) => state.safe);
  if (!safe) return null;
  return (
    <div className={styles.safeArea} data-testid="film-stage-safe-area" data-top={safe.top} data-bottom={safe.bottom} data-left={safe.left} data-right={safe.right} aria-hidden="true">
      <span className={styles.safeBand} style={{ left: 0, right: 0, top: 0, height: percent(safe.top) }} />
      <span className={styles.safeBand} style={{ left: 0, right: 0, bottom: 0, height: percent(safe.bottom) }} />
      <span className={styles.safeBand} style={{ left: 0, top: percent(safe.top), bottom: percent(safe.bottom), width: percent(safe.left) }} />
      <span className={styles.safeBand} style={{ right: 0, top: percent(safe.top), bottom: percent(safe.bottom), width: percent(safe.right) }} />
      <span className={styles.safeEdge} style={{ left: percent(safe.left), right: percent(safe.right), top: percent(safe.top), bottom: percent(safe.bottom) }} />
    </div>
  );
}
