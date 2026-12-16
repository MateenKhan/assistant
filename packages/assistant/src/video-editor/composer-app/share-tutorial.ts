import type { TutorialShareOutcome } from '../packages/composer';
import { COMPOSER_TUTORIAL_PATH } from './tutorial-address';

const TUTORIAL_SHARE_TITLE = 'Learn to play music on pads';
const TOUCH_SCREEN = '(pointer: coarse)';
const CANCELLED = 'AbortError';

const tutorialAddress = (): string => `${location.origin}${COMPOSER_TUTORIAL_PATH}/`;

async function copied(url: string): Promise<TutorialShareOutcome> {
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function shareTutorial(): Promise<TutorialShareOutcome> {
  const url = tutorialAddress();
  if (typeof navigator.share !== 'function' || !matchMedia(TOUCH_SCREEN).matches) return copied(url);
  try {
    await navigator.share({ title: TUTORIAL_SHARE_TITLE, url });
    return 'shared';
  } catch (error) {
    return error instanceof DOMException && error.name === CANCELLED ? 'cancelled' : copied(url);
  }
}
