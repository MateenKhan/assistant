import type { CSSProperties } from 'react';
import type { EditorGateId } from '../../cutting-room/host/contract';
import { useGateMark } from '../../cutting-room/host/account';
import { IconButton } from '../../components/IconButton';
import type { IconProps } from '../../components/EditorIcons';
import { LockSpot } from '../../components/LockSpot';
import { asGateId, PaidBadge, pressGate, withLockWords } from '../../components/PaidBadge';
import styles from '../animate-view.module.css';
import toolStyles from '../../cutting-room/tools/tool-row.module.css';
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

type ToolProps = {
  readonly row: AnimateToolRow;
  readonly selected: boolean;
  readonly onSelect: (id: string) => void;
};

function PlainTool({ row, selected, onSelect }: Readonly<ToolProps>): JSX.Element {
  return (
    <IconButton
      icon={row.icon as (props: IconProps) => JSX.Element}
      label={row.label}
      caption={row.caption}
      pressed={selected}
      hue={row.tone}
      data={{ 'data-kind': row.tone }}
      testId={`animate-tool-${row.id}`}
      onClick={() => onSelect(row.id)}
    />
  );
}

function GatedTool({ row, selected, onSelect, gate }: Readonly<ToolProps & { readonly gate: EditorGateId }>): JSX.Element {
  const mark = useGateMark(gate);
  return (
    <LockSpot mark={mark} testId={`animate-tool-${row.id}-spot`}>
      <IconButton
        icon={row.icon as (props: IconProps) => JSX.Element}
        label={withLockWords(row.label, mark)}
        caption={row.caption}
        pressed={selected}
        hue={row.tone}
        data={{ 'data-kind': row.tone }}
        testId={`animate-tool-${row.id}`}
        disabled={mark.locked}
        tooltip={!mark.locked}
        explainOnPress
        onClick={() => pressGate(gate, () => onSelect(row.id))}
      />
      <PaidBadge gate={gate} testId={`animate-tool-${row.id}-paid`} />
    </LockSpot>
  );
}

export function AnimateToolGrid({ rows, selectedId, onSelect }: Readonly<Props>): JSX.Element {
  return (
    <div className={`${toolStyles.tools} ${styles.toolGrid}`} style={GRID_LOOK} data-testid="animate-tools">
      <div className={toolStyles.row} role="toolbar" aria-label="Animate tools">
        {rows.map((row) => {
          const gate = asGateId(row.gate);
          const selected = row.id === selectedId;
          return gate ? (
            <GatedTool key={row.id} row={row} selected={selected} onSelect={onSelect} gate={gate} />
          ) : (
            <PlainTool key={row.id} row={row} selected={selected} onSelect={onSelect} />
          );
        })}
      </div>
    </div>
  );
}
