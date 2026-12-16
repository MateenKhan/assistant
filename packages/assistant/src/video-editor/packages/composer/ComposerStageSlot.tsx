import { lazy, Suspense } from 'react';
import { usePhoneLayout } from '../../components/tree/coarse-pointer';
import { ComposerFullScreen } from './ComposerFullScreen';
import { useComposerUi } from './composer-ui';
import { useFullScreenOwner } from './full-screen-pads';

const ComposerPads = lazy(() => import('./ComposerPads'));

export function ComposerStageSlot(): JSX.Element | null {
  const shown = useComposerUi((state) => state.shown);
  const fullScreen = useComposerUi((state) => state.fullScreen);
  const phone = usePhoneLayout();
  const owner = useFullScreenOwner(phone);
  if (!shown) return null;
  const pads = (
    <Suspense fallback={null}>
      <ComposerPads />
    </Suspense>
  );
  if (!(phone && fullScreen)) return pads;
  return owner ? <ComposerFullScreen>{pads}</ComposerFullScreen> : null;
}
