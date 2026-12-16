export type HistoryPart = {
  readonly name: string;
  readonly kept: boolean;
  readonly read: () => unknown;
  readonly write: (value: unknown) => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly same?: (a: unknown, b: unknown) => boolean;
  readonly after?: () => void;
  readonly stored?: (value: unknown) => unknown;
  readonly revived?: (stored: unknown, present: unknown) => unknown;
};

const parts: HistoryPart[] = [];

export function addHistoryPart(part: HistoryPart): void {
  const at = parts.findIndex((one) => one.name === part.name);
  if (at >= 0) parts[at] = part;
  else parts.push(part);
}

export function historyParts(): readonly HistoryPart[] {
  return parts;
}
