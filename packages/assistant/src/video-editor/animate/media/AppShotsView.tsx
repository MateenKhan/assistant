import { useEffect, useMemo, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose } from '../../components/EditorIcons';
import { type CameraShots, cameraShotsLoad } from '../../packages/video-editor';
import { DragCards } from '../desktop/DragCards';
import { matchingShots } from './media-menu';
import menu from './media-menu.module.css';
import { setMediaProblem } from './media-store';

function useCameraShots(): CameraShots | null | 'loading' {
  const [source, setSource] = useState<CameraShots | null | 'loading'>('loading');
  useEffect(() => {
    const load = cameraShotsLoad();
    let live = true;
    if (!load) setSource(null);
    else
      load().then(
        (loaded) => {
          if (live) setSource(loaded);
        },
        (error: Error) => {
          setMediaProblem(`The camera shots could not be loaded: ${error.message}`);
          if (live) setSource(null);
        },
      );
    return () => {
      live = false;
    };
  }, []);
  return source;
}

function ShotSearch({ text, onText }: Readonly<{ text: string; onText: (next: string) => void }>): JSX.Element {
  return (
    <div className={menu.search}>
      <input
        className={menu.searchInput}
        type="text"
        role="searchbox"
        value={text}
        placeholder="Search shots"
        aria-label="Search the camera shots"
        data-testid="animate-media-shot-search"
        onChange={(event) => onText(event.currentTarget.value)}
      />
      {text && <IconButton icon={IconClose} label="Clear the search" testId="animate-media-shot-search-clear" onClick={() => onText('')} />}
    </div>
  );
}

function ShotsGrid({ source }: Readonly<{ source: CameraShots }>): JSX.Element {
  const [text, setText] = useState('');
  const all = useMemo(() => source.cards(), [source]);
  const found = useMemo(() => matchingShots(all, text), [all, text]);
  const { Hint } = source;
  return (
    <>
      <Hint />
      <ShotSearch text={text} onText={setText} />
      {found.length === 0 ? (
        <span className={menu.empty} data-testid="animate-media-shots-none">
          No shot matches
        </span>
      ) : (
        <DragCards items={found} testId="animate-media-shots" />
      )}
    </>
  );
}

export function AppShotsView(): JSX.Element | null {
  const source = useCameraShots();
  if (source === 'loading') return null;
  if (!source) {
    return (
      <span className={menu.empty} data-testid="animate-media-shots-empty">
        This design has no camera shots yet.
      </span>
    );
  }
  return <ShotsGrid source={source} />;
}
