import { createElement } from 'react';
import type { SharePopProps } from './contract';
import { installedHost } from './current';

export function ManagedLinkPop(props: SharePopProps): JSX.Element | null {
  const Pop = installedHost()?.share?.Pop;
  return Pop ? createElement(Pop, props) : null;
}

export const ShareLinkPop = ManagedLinkPop;
