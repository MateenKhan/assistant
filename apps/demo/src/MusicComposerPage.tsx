import '@airtajal/assistant/video-editor.css';
import './editor-demo.css';
import { MusicComposer } from '@airtajal/assistant/video-editor';

export function MusicComposerPage() {
  return (
    <main className="demo-editor-page" data-testid="music-composer-page">
      <MusicComposer />
    </main>
  );
}
