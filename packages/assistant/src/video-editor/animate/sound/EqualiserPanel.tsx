import { useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { tileDrawing } from '../legacy/cutting-room/equaliser/eq-drawing';
import type { Equaliser } from '../legacy/cutting-room/equaliser/equaliser';
import { EqualiserGraph } from '../legacy/cutting-room/equaliser/equaliser-graph';
import styles from '../legacy/cutting-room/equaliser/equaliser-styles';
import { FAMILY_ICONS } from '../legacy/cutting-room/equaliser/family-icons';
import {
  equaliserOf,
  FLAT_SOUND_ID,
  READY_SOUNDS,
  SOUND_FAMILIES,
  type SoundFamily,
  soundOf,
  soundsIn,
} from '../legacy/cutting-room/equaliser/sounds';
import { GraphTile, GraphTiles, TILE_DRAWING } from '../legacy/cutting-room/host/curve-graph';
import rows from '../rows/audio-rows.module.css';

export const FLAT_SOUND = equaliserOf(READY_SOUNDS[0]);
const TILE_DRAWINGS: ReadonlyMap<string, string> = new Map(
  READY_SOUNDS.map((row) => [row.id, tileDrawing(equaliserOf(row), TILE_DRAWING)]),
);

function familyOf(equaliser: Equaliser): SoundFamily {
  return soundOf(equaliser.sound ?? FLAT_SOUND_ID)?.family ?? 'music';
}

type PanelProps = {
  readonly id: string;
  readonly name: string;
  readonly equaliser: Equaliser;
  readonly onChange: (next: Equaliser) => void;
};

export function EqualiserPanel({ id, name, equaliser, onChange }: PanelProps): JSX.Element {
  const [family, setFamily] = useState<SoundFamily>(() => familyOf(equaliser));
  const families = (
    <div className={styles.families} role="group" aria-label="Kinds of ready-made sound" data-testid="animate-equaliser-families">
      {SOUND_FAMILIES.map((each) => (
        <IconButton
          key={each.id}
          icon={FAMILY_ICONS[each.id]}
          label={`${each.name}: ${each.hint}`}
          caption={each.name}
          testId={`animate-equaliser-family-${each.id}`}
          pressed={family === each.id}
          onClick={() => setFamily(each.id)}
        />
      ))}
    </div>
  );
  return (
    <div className={rows.panel} data-testid="animate-equaliser-options" data-clip={id} data-sound={equaliser.sound ?? ''}>
      <span className={rows.heading}>{name}</span>
      <EqualiserGraph itemId={id} equaliser={equaliser} onChange={onChange} onReset={() => onChange(FLAT_SOUND)} above={families}>
        <GraphTiles label="Ready-made sounds" testId="animate-equaliser-tiles" data={{ 'data-family': family }}>
          {soundsIn(family).map((row) => (
            <GraphTile
              key={row.id}
              name={row.name}
              hint={row.hint}
              drawing={TILE_DRAWINGS.get(row.id) ?? ''}
              testId={`animate-equaliser-tile-${row.id}`}
              pressed={equaliser.sound === row.id}
              onPick={() => onChange(equaliserOf(row))}
            />
          ))}
        </GraphTiles>
      </EqualiserGraph>
    </div>
  );
}
