import type { EditorTrackKind } from '../../cutting-room/host/contract';
import { installedHost } from '../../cutting-room/host/current';

const NO_ROWS: readonly EditorTrackKind[] = [];

export function hostTrackRows(): readonly EditorTrackKind[] {
  return installedHost()?.tracks ?? NO_ROWS;
}

export function hostTrackRow(kind: string): EditorTrackKind | undefined {
  return hostTrackRows().find((row) => row.kind === kind);
}
