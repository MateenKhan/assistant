import '@jugaaadi/assistant/video-editor.css';
import './editor-demo.css';
import { DEFAULT_LOCKED_LINK, MusicComposer, OPEN_PLAN } from '@jugaaadi/assistant/video-editor';

const OPEN_PLAN_QUERY = 'open';

function hostFromAddress() {
  const plan = new URLSearchParams(window.location.search).get('plan');
  return plan === OPEN_PLAN_QUERY ? { plan: OPEN_PLAN, account: OPEN_PLAN } : undefined;
}

export function MusicComposerPage() {
  return (
    <main className="demo-editor-page" data-testid="music-composer-page" data-locked-url={DEFAULT_LOCKED_LINK.url} data-locked-words={DEFAULT_LOCKED_LINK.hiddenText}>
      <MusicComposer host={hostFromAddress()} />
    </main>
  );
}
