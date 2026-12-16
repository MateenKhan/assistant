import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { startVideoEditor } from '../video-editor-app/start-video-editor';
import { VideoEditorApp } from '../video-editor-app/VideoEditorApp';
import { type AppHosts, captureHosts, followHosts } from './active-hosts';
import { claimLayerTarget, EDITOR_ROOT_CLASS } from './editor-root';
import { EditorBoundary } from './EditorBoundary';
import { HostScope } from './HostScope';
import { holdPage } from './page-lifetime';
import { PAGE_RELEASES } from './page-releases';

export type VideoEditorProps = { readonly host?: Partial<VideoEditorHost> };

export function VideoEditor({ host }: VideoEditorProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [hosts, setHosts] = useState<AppHosts | null>(null);
  useEffect(() => {
    if (!box) return;
    const unclaim = claimLayerTarget(box);
    const stop = startVideoEditor({ ...STANDALONE_HOST, ...host } as VideoEditorHost);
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
            <VideoEditorApp />
          </HostScope>
        ) : null}
      </EditorBoundary>
    </div>
  );
}

export function mountVideoEditor(element: HTMLElement, host?: Partial<VideoEditorHost>): () => void {
  const root = createRoot(element);
  root.render(
    <StrictMode>
      <VideoEditor host={host} />
    </StrictMode>,
  );
  const letGo = holdPage(PAGE_RELEASES);
  return () => {
    root.unmount();
    letGo();
  };
}
