export const COMPOSER_TUTORIAL_PATH = '/composer/tutorial';

const withoutTrailingSlash = (pathname: string): string => (pathname.endsWith('/') ? pathname.slice(0, -1) : pathname);

export function isTutorialAddress(pathname: string): boolean {
  return withoutTrailingSlash(pathname) === COMPOSER_TUTORIAL_PATH;
}

export function openTutorialForAddress(pathname: string): void {
  if (!isTutorialAddress(pathname)) return;
  void import('../packages/composer/tutorial-store').then(({ openTutorial }) => openTutorial());
}
