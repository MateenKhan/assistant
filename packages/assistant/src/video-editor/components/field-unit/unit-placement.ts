export type UnitPlace = 'inline' | 'below' | 'hidden';

export type FieldBoxes = {
  rowLeft: number;
  inputLeft: number;
  inputRight: number;
  borderLeft: number;
  borderRight: number;
  paddingLeft: number;
  scrollLeft: number;
  textWidth: number;
  unitWidth: number;
  gap: number;
  statusLeft: number | null;
  editing: boolean;
  previous: UnitPlace | null;
};

export type UnitPlacement = {
  place: UnitPlace;
  left: number;
};

export function placeUnit(boxes: Readonly<FieldBoxes>): UnitPlacement {
  const textEnd = boxes.inputLeft + boxes.borderLeft + boxes.paddingLeft + boxes.textWidth - boxes.scrollLeft;
  const left = textEnd + boxes.gap - boxes.rowLeft;
  const fieldEnd = boxes.inputRight - boxes.borderRight - boxes.paddingLeft;
  const limit = Math.min(fieldEnd, boxes.statusLeft ?? fieldEnd) - boxes.rowLeft;
  if (left + boxes.unitWidth <= limit) return { place: 'inline', left };
  if (!boxes.editing || boxes.previous === 'below') return { place: 'below', left };
  return { place: 'hidden', left };
}
