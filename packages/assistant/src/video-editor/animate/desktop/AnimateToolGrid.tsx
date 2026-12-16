import type { CSSProperties } from 'react';
import { asGateId, pressPaid } from '../../account/paid-mark';
import { IconButton } from '../../components/IconButton';
import type { IconProps } from '../../components/icons';
import { PAID_BADGE_HOST, PaidBadge } from '../../components/PaidBadge';
import styles from '../Animate.module.css';
import toolStyles from '../legacy/cutting-room/tools/tool-row-styles';
import type { AnimateToolRow } from '../tools/animate-tool-row';

const TOOLS_PER_ROW = 2;
const GRID_LOOK = {
  '--tools-per-row': TOOLS_PER_ROW,
  '--tools-cell-most': '50%',
} as CSSProperties;

type Props = {
  readonly rows: readonly AnimateToolRow[];
  readonly selectedId: string;
  readonly onSelect: (id: string) => void;
};

export function AnimateToolGrid({ rows, selectedId, onSelect }: Readonly<Props>): JSX.Element {
  return (
    <div className={`${toolStyles.tools} ${styles.toolGrid}`} style={GRID_LOOK} data-testid="animate-tools">
      <div className={toolStyles.row} role="toolbar" aria-label="Animate tools">
        {rows.map((row) => {
          const gate = asGateId(row.gate);
          const button = (
            <IconButton
              key={row.id}
              icon={row.icon as (props: IconProps) => JSX.Element}
              label={row.label}
              caption={row.caption}
              pressed={row.id === selectedId}
              hue={row.tone}
              data={{ 'data-kind': row.tone }}
              testId={`animate-tool-${row.id}`}
              onClick={() => (gate ? pressPaid(gate, () => onSelect(row.id)) : onSelect(row.id))}
            />
          );
          return gate ? (
            <span key={row.id} className={PAID_BADGE_HOST}>
              {button}
              <PaidBadge gate={gate} testId={`animate-tool-${row.id}-paid`} />
            </span>
          ) : (
            button
          );
        })}
      </div>
    </div>
  );
}
