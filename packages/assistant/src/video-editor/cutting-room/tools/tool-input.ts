import type { Edit } from '../model/timeline';

export type ToolSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'picture'; readonly itemId: string }
  | { readonly kind: 'music'; readonly itemId: string }
  | { readonly kind: 'text'; readonly itemId: string };

export type SelectionKind = ToolSelection['kind'];

export type ToolsInput = {
  readonly selection: ToolSelection;
  readonly film: Edit;
  readonly playMs: number;
  readonly onChange: (next: Edit) => void;
  readonly onDone: () => void;
  readonly onSelect: (selection: ToolSelection) => void;
  readonly newId: () => string;
  readonly onAddFromDevice: () => void;
  readonly onAddOnTop?: () => void;
  readonly onAddMusic: () => void;
  readonly onAddFromApp?: () => void;
  readonly hasSound?: (takeId: string) => boolean;
};

export const NOTHING_SELECTED: ToolSelection = { kind: 'none' };

export function applyOnce(input: ToolsInput, next: Edit): void {
  input.onChange(next);
  input.onDone();
}
