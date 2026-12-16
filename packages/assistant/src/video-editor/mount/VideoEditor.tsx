import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import type { VideoEditorHost } from '../cutting-room/host/contract';
import { STANDALONE_HOST } from '../cutting-room/host/standalone';
import { startVideoEditor } from '../video-editor-app/start-video-editor';
import { VideoEditorApp } from '../video-editor-app/VideoEditorApp';
import { EDITOR_ROOT_CLASS, setLayerTarget } from './editor-root';

export type VideoEditorProps = { readonly host?: Partial<VideoEditorHost> };

export function VideoEditor({ host }: VideoEditorProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!box) return;
    setLayerTarget(box);
    const stop = startVideoEditor({ ...STANDALONE_HOST, ...host } as VideoEditorHost);
    setStarted(true);
    return () => {
      setStarted(false);
      stop();
      setLayerTarget(null);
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
  return () => root.unmount();
}
