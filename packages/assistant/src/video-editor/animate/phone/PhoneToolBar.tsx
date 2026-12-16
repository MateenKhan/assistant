import { asGateId, pressPaid } from '../../account/paid-mark';
import { IconButton } from '../../components/IconButton';
import { hueStyle } from '../../components/icon-hue';
import { PAID_BADGE_HOST, PaidBadge } from '../../components/PaidBadge';
import type { AnimateToolRow } from '../tools/animate-tool-row';
import styles from './AnimatePhone.module.css';

type Props = {
  readonly rows: readonly AnimateToolRow[];
  readonly openId: string | null;
  readonly label: string;
  readonly onToggle: (row: AnimateToolRow) => void;
};

export function PhoneToolBar({ rows, openId, label, onToggle }: Readonly<Props>): JSX.Element {
  return (
    <nav className={styles.tools} data-testid="animate-phone-tools" aria-label={label}>
      {rows.map((row) => (
        <span key={row.id} className={`${styles.tool} ${PAID_BADGE_HOST}`} style={hueStyle(row.tone)}>
          <IconButton
            icon={(props) => <row.icon {...props} />}
            label={row.label}
            caption={row.caption}
            testId={`animate-phone-tool-${row.id}`}
            pressed={row.id === openId}
            tooltip={false}
            onClick={() => {
              const gate = asGateId(row.gate);
              if (gate && row.id !== openId) pressPaid(gate, () => onToggle(row));
              else onToggle(row);
            }}
          />
          <PaidBadge gate={asGateId(row.gate)} testId={`animate-phone-tool-${row.id}-paid`} />
        </span>
      ))}
    </nav>
  );
}
