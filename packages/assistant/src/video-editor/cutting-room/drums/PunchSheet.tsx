import { beatsSwitched } from '../beats/beat-marks';
import { withPieceBeats } from '../model/piece-beats';
import type { ValueRow } from '../sheets/value-rows';
import { ValueSheet } from '../sheets/ValueSheet';
import { selectedBeats } from '../tools/beat-tools';
import type { SheetProps } from '../tools/SoundSheets';
import { NO_PUNCH, type Punch } from './punch';

type PunchValue = { readonly amount: number; readonly soften: number };

const PERCENT = 100;
const NONE = 0;
const SLIDER_STEP = 1;
const UNIT_PER_SHOWN = 1;

const PUNCH_ROWS: readonly ValueRow<PunchValue>[] = [
  { key: 'amount', caption: 'Punch', testId: 'cutting-punch-amount', min: NONE, max: PERCENT, step: SLIDER_STEP, neutral: NONE, suffix: '%', storedPerShown: UNIT_PER_SHOWN },
  { key: 'soften', caption: 'Soften between', testId: 'cutting-punch-soften', min: NONE, max: PERCENT, step: SLIDER_STEP, neutral: NONE, suffix: '%', storedPerShown: UNIT_PER_SHOWN },
];

const asIs = (value: PunchValue) => value;

export function PunchSheet({ input, selected }: Readonly<SheetProps>): JSX.Element | null {
  const beats = selectedBeats({ film: input.film, selected });
  if (!beats || selected.kind === 'none') return null;
  const punch: Punch = beats.edits?.punch ?? NO_PUNCH;
  const write = (next: PunchValue) =>
    withPieceBeats(input.film, selected.itemId, (edits) => ({ ...(edits ?? beatsSwitched(edits)), punch: { amount: next.amount / PERCENT, soften: next.soften / PERCENT } }));
  return (
    <ValueSheet
      title="Punch"
      testId="cutting-punch-sheet"
      rows={PUNCH_ROWS}
      value={{ amount: Math.round(punch.amount * PERCENT), soften: Math.round(punch.soften * PERCENT) }}
      normalise={asIs}
      onChange={(next) => input.onChange(write(next))}
      onDone={input.onDone}
    />
  );
}
