import { type ChangeEvent, lazy, Suspense, useCallback, useRef, useState } from 'react';
import { IconButton } from '../components/IconButton';
import { IconArchive, IconDocument } from '../components/EditorIcons';
import styles from './animate-view.module.css';
import { animateSurface } from './animate-surface';
import anchor from './saving/saving-anchor.module.css';

const SavingLayer = lazy(() => import('./saving/SavingLayer'));

const NOT_A_FILM = 'That file is not a film saved from Animate.';
const IS_A_DESIGN = 'That is a cupboard design, not a film. Open it from the Share menu.';
const UNREADABLE = 'That file could not be read.';

async function openPicked(file: File): Promise<string | null> {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return UNREADABLE;
  }
  const film = await animateSurface().film();
  if (await film.open(data)) return null;
  const kind = typeof data === 'object' && data !== null ? (data as { kind?: unknown }).kind : undefined;
  return kind === 'design' ? IS_A_DESIGN : NOT_A_FILM;
}

export function AnimateFilmFile(): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const saveSpot = useRef<HTMLSpanElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState({ loaded: false, open: false });
  const closeChooser = useCallback(() => setSaving({ loaded: true, open: false }), []);
  const openChooser = (): void => {
    setSaving((before) => ({ loaded: true, open: !before.open }));
  };
  const onPicked = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void openPicked(file).then(setMessage);
  };
  return (
    <>
      {message && (
        <span className={styles.filmMessage} role="status" data-testid="animate-film-message">
          {message}
        </span>
      )}
      <span ref={saveSpot} className={anchor.anchor}>
        <IconButton icon={IconDocument} label="Save film" testId="animate-film-save" onClick={openChooser} />
        {saving.loaded && (
          <Suspense fallback={null}>
            <SavingLayer open={saving.open} anchor={saveSpot} onClose={closeChooser} onNotice={setMessage} />
          </Suspense>
        )}
      </span>
      <IconButton icon={IconArchive} label="Open film" testId="animate-film-open" onClick={() => input.current?.click()} />
      <input ref={input} type="file" accept=".zelva" hidden data-testid="animate-film-open-input" onChange={onPicked} />
    </>
  );
}
