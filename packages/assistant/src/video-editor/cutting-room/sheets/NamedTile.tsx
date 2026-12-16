import type { CSSProperties } from 'react';
import styles from './Sheets.module.css';
import type { PanelIcon } from './text-panel-icons';

type Props = {
  readonly name: string;
  readonly testId: string;
  readonly chosen: boolean;
  readonly onChoose: () => void;
  readonly paint?: string;
  readonly icon?: PanelIcon;
};

export function NamedTile({ name, testId, chosen, onChoose, paint, icon: Icon }: Readonly<Props>): JSX.Element {
  const swatch: CSSProperties | undefined = paint ? { background: paint } : undefined;
  return (
    <button
      type="button"
      className={styles.tile}
      aria-pressed={chosen}
      data-testid={testId}
      data-chip={Icon ? '' : undefined}
      onClick={onChoose}
    >
      {swatch && <span className={styles.tileSwatch} style={swatch} aria-hidden="true" />}
      {Icon && !swatch && <Icon />}
      <span className={styles.tileName}>{name}</span>
    </button>
  );
}
