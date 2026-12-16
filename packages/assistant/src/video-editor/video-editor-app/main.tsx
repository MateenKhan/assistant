import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import { startVideoEditor } from './start-video-editor';
import { VideoEditorApp } from './VideoEditorApp';

const ROOT_MISSING = '#root is missing from video-editor/index.html';

const container = document.getElementById('root');
if (!container) throw new Error(ROOT_MISSING);

startVideoEditor();
createRoot(container).render(
  <StrictMode>
    <VideoEditorApp />
  </StrictMode>,
);
