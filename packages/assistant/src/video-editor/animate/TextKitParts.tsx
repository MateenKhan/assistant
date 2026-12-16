import { HostColourPicker } from '../components/DefaultColourPicker';
import type { TextKitParts } from '../packages/text';
import { EventsSheet } from '../cutting-room/event-kinds/EventsSheet';
import { OverlaysSheet } from '../cutting-room/overlays/OverlaysSheet';
import { clampPlacement, type Placement } from '../cutting-room/placement/placement';
import { PresetsSheet } from '../cutting-room/presets/PresetsSheet';
import { TemplateShelf } from '../cutting-room/presets/TemplateShelf';
import { CaptionStyleTile } from '../cutting-room/sheets/CaptionStyleTile';
import { LineStyleRows } from '../cutting-room/sheets/LineStyleRows';
import sheet from '../cutting-room/sheets/sheets-view.module.css';
import { StyleControls } from '../cutting-room/sheets/StyleControls';
import { AlignRow, FontList, SwatchRow } from '../cutting-room/sheets/TextControls';
import { TitleTiles } from '../cutting-room/sheets/TitleTiles';
import { ValueRowControl } from '../cutting-room/sheets/ValueRowControl';
import { PLACEMENT_ROWS, withNeutralValue, withShownValue } from '../cutting-room/sheets/value-rows';
import type { SheetProps } from '../cutting-room/tools/SoundSheets';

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
