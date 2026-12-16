import { useMemo, type ReactNode } from 'react';
import { IconButton } from '../IconButton';
import type { IconProps } from '../EditorIcons';
import styles from './graph-tile.module.css';

export const TILE_DRAWING = { width: 40, height: 20 } as const;

function drawingIcon(points: string): (props: IconProps) => JSX.Element {
  return function TileDrawing() {
    return (
      <svg className={styles.drawing} viewBox={`0 0 ${TILE_DRAWING.width} ${TILE_DRAWING.height}`} aria-hidden="true">
        <polyline points={points} />
      </svg>
    );
  };
}

type TileProps = Readonly<{ name: string; hint: string; drawing: string; testId: string; pressed: boolean; onPick: () => void }>;

export function GraphTile({ name, hint, drawing, testId, pressed, onPick }: TileProps): JSX.Element {
  const icon = useMemo(() => drawingIcon(drawing), [drawing]);
  return (
    <span className={styles.tile} data-testid={`${testId}-slot`}>
      <IconButton icon={icon} label={`${name}: ${hint}`} caption={name} testId={testId} side="top" pressed={pressed} data={{ 'data-name': name, 'data-drawing': drawing }} onClick={onPick} />
    </span>
  );
}

export function GraphTiles({ label, testId, data, children }: Readonly<{ label: string; testId?: string; data?: Record<string, string>; children: ReactNode }>): JSX.Element {
  return (
    <div className={styles.tiles} role="group" aria-label={label} data-testid={testId} {...(data ?? {})}>
      {children}
    </div>
  );
}
