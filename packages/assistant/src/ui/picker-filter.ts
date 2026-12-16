export type PickerOption = {
  value: string;
  label: string;
};

export function filterOptions(options: readonly PickerOption[], query: string): PickerOption[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [...options];
  return options.filter(
    (option) => option.label.toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle),
  );
}

export function stepIndex(current: number, step: number, length: number): number {
  if (length === 0) return 0;
  return Math.min(Math.max(current + step, 0), length - 1);
}
