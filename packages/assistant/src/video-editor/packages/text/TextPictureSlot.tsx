import { lazy, Suspense } from 'react';

const AnimateTextPicture = lazy(() => import('./AnimateTextPicture'));

export function TextPictureSlot(): JSX.Element {
  return (
    <Suspense fallback={null}>
      <AnimateTextPicture />
    </Suspense>
  );
}
