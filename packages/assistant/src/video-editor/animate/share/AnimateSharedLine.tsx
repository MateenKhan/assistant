import { lazy, Suspense } from 'react';
import { usePhoneLayout } from '../../components/tree/coarse-pointer';
import { useSharedFilm } from '../../cutting-room/share/shared-film';
import styles from './animate-shared-line.module.css';

const SharedFilmLine = lazy(() => import('../../cutting-room/share/SharedFilmLine').then((module) => ({ default: module.SharedFilmLine })));

export function AnimateSharedLine(): JSX.Element | null {
  const shared = useSharedFilm((state) => state.ref !== null);
  const phone = usePhoneLayout();
  if (!shared) return null;
  return (
    <div className={phone ? styles.phone : styles.desktop} data-testid="animate-shared-line">
      <Suspense fallback={null}>
        <SharedFilmLine />
      </Suspense>
    </div>
  );
}
