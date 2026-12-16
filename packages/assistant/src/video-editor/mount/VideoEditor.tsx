import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { startVideoEditor } from '../video-editor-app/start-video-editor';
import { VideoEditorApp } from '../video-editor-app/VideoEditorApp';
import { claimLayerTarget, EDITOR_ROOT_CLASS } from './editor-root';
import { holdPage } from './page-lifetime';
import { PAGE_RELEASES } from './page-releases';

export type VideoEditorProps = { readonly host?: Partial<VideoEditorHost> };

export function VideoEditor({ host }: VideoEditorProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!box) return;
    const unclaim = claimLayerTarget(box);
    const stop = startVideoEditor({ ...STANDALONE_HOST, ...host } as VideoEditorHost);
    setStarted(true);
    return () => {
      setStarted(false);
      stop();
      unclaim();
    };
  }, [box]);
  return (
    <div ref={setBox} className={EDITOR_ROOT_CLASS}>
      {started ? <VideoEditorApp /> : null}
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
