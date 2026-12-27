import { keyOf } from '../../cutting-room/storage/storage-keys';
import { type PaneSizeOptions, usePaneSize as useSharedPane } from '../../../use-pane-size';
export type { PaneAxis, PaneHandle, PaneSizeOptions } from '../../../use-pane-size';

export function usePaneSize(options: PaneSizeOptions) {
  return useSharedPane({ ...options, storageKey: keyOf(options.storageKey) });
}
