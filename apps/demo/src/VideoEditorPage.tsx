import '@airtajal/assistant/video-editor.css';
import './editor-demo.css';
import { DEFAULT_LOCKED_LINK, OPEN_PLAN, VideoEditor } from '@airtajal/assistant/video-editor';

const OPEN_PLAN_QUERY = 'open';

function hostFromAddress() {
  const plan = new URLSearchParams(window.location.search).get('plan');
  return plan === OPEN_PLAN_QUERY ? { plan: OPEN_PLAN, account: OPEN_PLAN } : undefined;
}

export function VideoEditorPage() {
  return (
    <main className="demo-editor-page" data-testid="video-editor-page" data-locked-url={DEFAULT_LOCKED_LINK.url} data-locked-words={DEFAULT_LOCKED_LINK.hiddenText}>
      <VideoEditor host={hostFromAddress()} />
    </main>
  );
}
