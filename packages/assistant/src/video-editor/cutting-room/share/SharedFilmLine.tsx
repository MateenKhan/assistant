import { lazy, Suspense, useState } from 'react';
import { useGateStore, useSessionStore, VIDEO_FEATURE } from '../host/account';
import { IconButton } from '../host/button';
import { IconAccount, IconClose, IconDuplicate, IconShare } from '../host/icons';
import styles from './shared-film-line.module.css';
import { keepSharedCopy, useSharedFilm } from './shared-film';

const ManagedLinkPop = lazy(() => import('../host/share-pop').then((module) => ({ default: module.ManagedLinkPop })));

export const SHARED_MEDIA_WORDS = 'Its clip files are not shared yet: add the same files on this device to see them.';

function accessWords(title: string, access: 'view' | 'edit', needsSignIn: boolean, needsPlan: boolean): string {
  if (access === 'edit') return `Shared with you: your changes save to "${title}".`;
  if (needsPlan) return `Shared with you to edit: a plan with video making is needed to save changes to "${title}".`;
  if (needsSignIn) return `Shared with you to edit: sign in to save changes to "${title}".`;
  return `Shared with you to view: changes here do not change "${title}".`;
}

export function SharedFilmLine(): JSX.Element | null {
  const { ref, title, access, needsSignIn, needsPlan, mayManage, status, message, clipWords } = useSharedFilm();
  const mediaWords = clipWords === undefined ? SHARED_MEDIA_WORDS : clipWords;
  const signedIn = useSessionStore((state) => state.state === 'signed-in');
  const [hidden, setHidden] = useState(false);
  const [managing, setManaging] = useState(false);
  if (!ref || status === 'opening') return null;
  const words = status === 'failed' && message ? message : accessWords(title, access, needsSignIn, needsPlan);
  const signIn = () => useGateStore.getState().show({ kind: 'sign-in', feature: VIDEO_FEATURE });
  return (
    <>
      {!hidden && (
        <div className={styles.line} role="status" data-testid="editor-shared" data-access={access} data-status={status}>
          <p>
            <span data-testid="editor-shared-access">{words}</span>{' '}
            {status !== 'failed' && message && <span data-testid="editor-shared-message">{message} </span>}
            {mediaWords && <span data-testid="editor-shared-media">{mediaWords}</span>}
          </p>
          {mayManage && (
            <IconButton
              icon={IconShare}
              label={`Share settings for "${title}"`}
              testId="shared-link-manage"
              onClick={() => setManaging(true)}
            />
          )}
          {access === 'view' && signedIn && (
            <IconButton
              icon={IconDuplicate}
              label="Save a copy in your own projects"
              testId="editor-shared-copy"
              onClick={() => void keepSharedCopy()}
            />
          )}
          {access === 'view' && !signedIn && (
            <IconButton icon={IconAccount} label="Sign in" testId="editor-shared-sign-in" onClick={signIn} />
          )}
          <IconButton icon={IconClose} label="Hide this message" testId="editor-shared-close" onClick={() => setHidden(true)} />
        </div>
      )}
      {managing && (
        <Suspense fallback={null}>
          <ManagedLinkPop shared={{ ref, title }} copiedLine onClose={() => setManaging(false)} />
        </Suspense>
      )}
    </>
  );
}
