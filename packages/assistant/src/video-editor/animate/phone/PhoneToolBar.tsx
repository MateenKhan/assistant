import { useCallback, useRef, useState } from 'react';
import { useGateMark } from '../../cutting-room/host/account';
import type { EditorGateId } from '../../cutting-room/host/contract';
import { IconButton } from '../../components/IconButton';
import { hueStyle } from '../../components/icon-hue';
import { asGateId, LockCard, type LockCardPlace, lockCardPlaceOf, PAID_BADGE_HOST, PaidBadge, pressGate } from '../../components/PaidBadge';
import type { AnimateToolRow } from '../tools/animate-tool-row';
import styles from './animate-phone.module.css';

type Props = {
  readonly rows: readonly AnimateToolRow[];
  readonly openId: string | null;
  readonly label: string;
  readonly onToggle: (row: AnimateToolRow) => void;
};

type ToolProps = {
  readonly row: AnimateToolRow;
  readonly open: boolean;
  readonly onToggle: (row: AnimateToolRow) => void;
};

function PlainTool({ row, open, onToggle }: Readonly<ToolProps>): JSX.Element {
  return (
    <span className={`${styles.tool} ${PAID_BADGE_HOST}`} style={hueStyle(row.tone)}>
      <IconButton
        icon={(props) => <row.icon {...props} />}
        label={row.label}
        caption={row.caption}
        testId={`animate-phone-tool-${row.id}`}
        pressed={open}
        tooltip={false}
        onClick={() => onToggle(row)}
      />
    </span>
  );
}

function GatedTool({ row, open, onToggle, gate }: Readonly<ToolProps & { readonly gate: EditorGateId }>): JSX.Element {
  const mark = useGateMark(gate);
  const hostRef = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<LockCardPlace | null>(null);
  const close = useCallback(() => setPlace(null), []);
  const press = (): void => {
    if (mark.locked) setPlace(lockCardPlaceOf(hostRef.current));
    else if (open) onToggle(row);
    else pressGate(gate, () => onToggle(row));
  };
  return (
    <span ref={hostRef} className={`${styles.tool} ${PAID_BADGE_HOST}`} style={hueStyle(row.tone)} data-locked={mark.locked ? 'true' : undefined}>
      <IconButton
        icon={(props) => <row.icon {...props} />}
        label={row.label}
        caption={row.caption}
        testId={`animate-phone-tool-${row.id}`}
        pressed={open}
        tooltip={false}
        disabled={mark.locked}
        explainOnPress
        onClick={press}
      />
      <PaidBadge gate={gate} testId={`animate-phone-tool-${row.id}-paid`} />
      {mark.locked && place !== null && <LockCard mark={mark} place={place} testId={`animate-phone-tool-${row.id}-card`} onClose={close} />}
    </span>
  );
}

export function PhoneToolBar({ rows, openId, label, onToggle }: Readonly<Props>): JSX.Element {
  return (
    <nav className={styles.tools} data-testid="animate-phone-tools" aria-label={label}>
      {rows.map((row) => {
        const gate = asGateId(row.gate);
        const open = row.id === openId;
        return gate ? (
          <GatedTool key={row.id} row={row} open={open} onToggle={onToggle} gate={gate} />
        ) : (
          <PlainTool key={row.id} row={row} open={open} onToggle={onToggle} />
        );
      })}
    </nav>
  );
}
