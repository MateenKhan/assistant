import type { ReactNode } from 'react';
import { FullScreenLayer } from '../../components/FullScreenLayer';
import { ComposerCornerCluster } from './ComposerCornerCluster';

export function ComposerFullScreen({ children }: Readonly<{ children: ReactNode }>): JSX.Element {
  return (
    <FullScreenLayer testId="composer-full-screen" cluster={<ComposerCornerCluster />}>
      {children}
    </FullScreenLayer>
  );
}
