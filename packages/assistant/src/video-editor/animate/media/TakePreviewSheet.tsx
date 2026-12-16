import { useEffect } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconRetry, IconTick } from '../../components/EditorIcons';
import { IconDelete } from '../../components/PanelIcons';
import { animateSurface } from '../animate-surface';
import { closeTakePreview, removeVideoClip, useVideoClips } from '../video-clips';
import styles from './media.module.css';

function retake(id: string, again: () => void): void {
  removeVideoClip(id);
  again();
}

function discard(id: string): void {
  removeVideoClip(id);
}

export function TakePreviewSheet(): JSX.Element | null {
  const id = useVideoClips((state) => state.previewId);
  const name = useVideoClips((state) => state.clips.find((clip) => clip.id === state.previewId)?.name ?? '');
  const again = animateSurface().retake;
  useEffect(() => {
    if (!id) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Enter') closeTakePreview();
      else if (event.key === 'Escape') discard(id);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id]);
  if (!id) return null;
  return (
    <section className={styles.sheet} role="dialog" aria-label="The clip just recorded" data-testid="animate-take-preview">
      <span>{`Keep "${name}"?`}</span>
      <div className={styles.sheetActions}>
        <IconButton
          icon={IconDelete}
          label="Discard it (Escape)"
          testId="animate-take-discard"
          side="top"
          hitPad
          onClick={() => discard(id)}
        />
        {again && (
          <IconButton
            icon={IconRetry}
            label="Record it again"
            testId="animate-take-retake"
            side="top"
            hitPad
            onClick={() => retake(id, again)}
          />
        )}
        <IconButton
          icon={IconTick}
          label="Keep it (Enter)"
          tone="accent"
          testId="animate-take-keep"
          side="top"
          hitPad
          onClick={closeTakePreview}
        />
      </div>
    </section>
  );
}
