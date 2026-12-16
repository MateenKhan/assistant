import { ASSISTANT_ENTRY, DEFAULT_ASSISTANT_CONFIG } from '@airtajal/assistant';
import { PrimitivesSection } from './PrimitivesSection';

export function DemoPage() {
  return (
    <main className="demo-page" data-testid="demo-page">
      <h1 className="demo-title">Assistant</h1>
      <p className="demo-placeholder" data-testid="assistant-placeholder">
        {ASSISTANT_ENTRY}
      </p>
      <p className="demo-quiet" data-testid="assistant-chat-access">
        {DEFAULT_ASSISTANT_CONFIG.chatAccess}
      </p>
      <PrimitivesSection />
    </main>
  );
}
