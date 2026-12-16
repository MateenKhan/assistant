import { lazy, Suspense } from 'react';
import { hasShare } from '../../cutting-room/host/share-address';
import { setShareFlow, useProjectSharing } from '../../cutting-room/share/share-project';

const FilmSharePopMount = lazy(() => import('./share-host'));

setShareFlow(async (localId, name) => (await import('./share-save-first')).shareAfterSaving(localId, name));

export function FilmSharePop(): JSX.Element | null {
  const sharing = useProjectSharing((state) => state.sharing !== null);
  if (!sharing || !hasShare()) return null;
  return (
    <Suspense fallback={null}>
      <FilmSharePopMount />
    </Suspense>
  );
}
