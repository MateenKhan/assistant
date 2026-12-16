import { HostColourPicker } from '../components/DefaultColourPicker';
import type { TextKitParts } from '../packages/text';
import { EventsSheet } from './legacy/cutting-room/event-kinds/events-sheet';
import { OverlaysSheet } from './legacy/cutting-room/overlays/overlays-sheet';
import { clampPlacement, type Placement } from './legacy/cutting-room/placement/placement';
import { PresetsSheet } from './legacy/cutting-room/presets/presets-sheet';
import { TemplateShelf } from './legacy/cutting-room/presets/template-shelf';
import { CaptionStyleTile } from './legacy/cutting-room/sheets/caption-style-tile';
import { LineStyleRows } from './legacy/cutting-room/sheets/line-style-rows';
import sheet from './legacy/cutting-room/sheets/sheets-styles';
import { StyleControls } from './legacy/cutting-room/sheets/style-controls';
import { AlignRow, FontList, SwatchRow } from './legacy/cutting-room/sheets/text-controls';
import { TitleTiles } from './legacy/cutting-room/sheets/title-tiles';
import { ValueRowControl } from './legacy/cutting-room/sheets/value-row-control';
import { PLACEMENT_ROWS, withNeutralValue, withShownValue } from './legacy/cutting-room/sheets/value-rows';
import type { SheetProps } from './legacy/cutting-room/tools/sound-sheets';

const KEEP = (): void => undefined;

function PlacementControls({
  placement,
  onChange,
}: Readonly<{
  placement: Placement;
  onChange: (next: Placement) => void;
}>): JSX.Element {
  const place = (next: Placement): void => onChange(clampPlacement(next));
  return (
    <>
      {PLACEMENT_ROWS.map((row) => (
        <ValueRowControl
          key={row.testId}
          row={row}
          stored={placement[row.key]}
          onShown={(raw) => place(withShownValue(row, placement, raw))}
          onReset={() => place(withNeutralValue(row, placement))}
          onRelease={KEEP}
        />
      ))}
    </>
  );
}

type HostSheet = (props: Readonly<SheetProps>) => JSX.Element | null;
const asPart = (component: HostSheet): TextKitParts['OverlaysSheet'] => component as unknown as TextKitParts['OverlaysSheet'];

export const INTERIOR_TEXT_PARTS: TextKitParts = {
  OverlaysSheet: asPart(OverlaysSheet),
  PresetsSheet: asPart(PresetsSheet),
  EventsSheet: asPart(EventsSheet),
  TitleTiles: TitleTiles as unknown as TextKitParts['TitleTiles'],
  TemplateShelf: TemplateShelf as unknown as TextKitParts['TemplateShelf'],
  StyleControls: StyleControls as unknown as TextKitParts['StyleControls'],
  FontList,
  SwatchRow,
  LineStyleRows: LineStyleRows as unknown as TextKitParts['LineStyleRows'],
  AlignRow,
  CaptionStyleTile: CaptionStyleTile as unknown as TextKitParts['CaptionStyleTile'],
  PlacementControls,
  ColourPicker: HostColourPicker,
  classes: {
    words: sheet.words,
    label: sheet.label,
    tiles: sheet.tiles,
    actions: sheet.actions,
    tokens: sheet.tokens,
  },
};
