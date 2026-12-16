import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import { StandaloneComposer } from '../composer-app/StandaloneComposer';
import { type SongKeeping, startStandaloneComposer } from '../composer-app/local-host';
import { openTutorialForAddress } from '../composer-app/tutorial-address';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { installEditorHost } from '../cutting-room/host/current';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { type AppHosts, captureHosts, followHosts } from './active-hosts';
import { claimLayerTarget, EDITOR_ROOT_CLASS } from './editor-root';
import { EditorBoundary } from './EditorBoundary';
import { HostScope } from './HostScope';
import { holdPage } from './page-lifetime';
import { PAGE_RELEASES } from './page-releases';

export type MusicComposerSettings = {
  readonly songKeeping: Partial<SongKeeping>;
  readonly tutorialFromAddress: boolean;
};

export const MUSIC_COMPOSER_SETTINGS: MusicComposerSettings = { songKeeping: {}, tutorialFromAddress: false };

export type MusicComposerProps = { readonly host?: Partial<VideoEditorHost>; readonly settings?: Partial<MusicComposerSettings> };

export function MusicComposer({ host, settings }: MusicComposerProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [hosts, setHosts] = useState<AppHosts | null>(null);
  useEffect(() => {
    if (!box) return;
    const chosen = { ...MUSIC_COMPOSER_SETTINGS, ...settings };
    const unclaim = claimLayerTarget(box);
    installEditorHost({ ...STANDALONE_HOST, ...host } as VideoEditorHost);
    const stop = startStandaloneComposer(chosen.songKeeping);
    if (chosen.tutorialFromAddress) openTutorialForAddress(location.pathname);
    const made = captureHosts(box);
    const leave = followHosts(made);
    setHosts(made);
    return () => {
      setHosts(null);
      stop();
      leave();
      unclaim();
    };
  }, [box]);
  return (
    <div ref={setBox} className={EDITOR_ROOT_CLASS}>
      <EditorBoundary onError={host?.reportError}>
        {hosts ? (
          <HostScope hosts={hosts}>
            <StandaloneComposer />
          </HostScope>
        ) : null}
      </EditorBoundary>
    </div>
  );
}

export function mountMusicComposer(
  element: HTMLElement,
  host?: Partial<VideoEditorHost>,
  settings?: Partial<MusicComposerSettings>,
): () => void {
  const root = createRoot(element);
  root.render(
    <StrictMode>
      <MusicComposer host={host} settings={settings} />
    </StrictMode>,
  );
  const letGo = holdPage(PAGE_RELEASES);
  return () => {
    root.unmount();
    letGo();
  };
}
