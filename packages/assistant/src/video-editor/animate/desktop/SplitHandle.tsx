import type { PaneAxis, PaneHandle } from '../../packages/video-editor';
import styles from '../animate-view.module.css';

type Props = {
  readonly name: string;
  readonly label: string;
  readonly axis: PaneAxis;
  readonly sizePx: number;
  readonly handle: PaneHandle;
};

export function SplitHandle({ name, label, axis, sizePx, handle }: Readonly<Props>): JSX.Element {
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      aria-valuenow={sizePx}
      className={styles.split}
      data-axis={axis}
      data-testid={`animate-split-${name}`}
      onPointerDown={handle.onPointerDown}
      onKeyDown={handle.onKeyDown}
      onDoubleClick={handle.onDoubleClick}
    />
  );
}
