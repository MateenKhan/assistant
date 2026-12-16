import { isStill } from './motion/text-motion';
import type { TextItem } from './text-item';
import { isPlainStyle } from './text-style';

export function isRichItem(item: TextItem): boolean {
  return !isStill(item.motion) || !isPlainStyle(item.style);
}
