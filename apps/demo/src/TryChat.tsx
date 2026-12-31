import { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AssistantPanel, type ActionApprovals, type ActionHost, type ChatTransport, type MessagesView } from '@jugaaadi/assistant';
import '@jugaaadi/assistant/styles.css';

const POLICY: ActionApprovals = {
  rules: [{ id: 'publish', label: 'Publish draft', level: 'always' }],
  resolve: () => null,
};

function Messages({ messages, renderChanges, ask }: MessagesView) {
  return <div role="log" aria-label="Conversation">
    {messages.length === 0 && <button type="button" data-testid="suggest-publish" aria-label="Ask to publish draft" onClick={() => ask('Publish draft')}>Publish draft ↗</button>}
    {messages.map(m => <div key={m.id} data-role={m.role}>{m.proposal ? renderChanges(m) : <p>{m.content}</p>}</div>)}
  </div>;
}

function TryChat() {
  const [published, setPublished] = useState(false);
  const draft = useRef({ published: false, revision: 0 });
  const transport = useMemo<ChatTransport>(() => ({
    async *send(messages) {
      const state = draft.current;
      if (!state.published && /^publish (the )?draft[.!]?$/i.test(messages.at(-1)?.content.trim() ?? '')) {
        yield { type: 'proposal', proposal: {
          changes: [{ id: 'status', action: 'publish', args: { revision: state.revision }, label: 'Release notes', before: 'Draft', after: 'Published' }],
          assumptions: [], openQuestions: [], understoodWithoutAI: true,
        } };
      } else {
        yield { type: 'text', delta: state.published ? 'Already published in this tab. Undo the change to start again.' : 'Try “Publish draft” to see a change card.' };
      }
      yield { type: 'done' };
    },
  }), []);
  const host = useMemo<ActionHost>(() => {
    function update(next: boolean) {
      draft.current = { published: next, revision: draft.current.revision + 1 };
      setPublished(next);
      return draft.current.revision;
    }
    return {
      async apply(change) {
        if (change.action !== 'publish' || change.args.revision !== draft.current.revision || draft.current.published) throw Error('Draft changed. Ask again.');
        return update(true);
      },
      async undo(token) {
        if (token !== draft.current.revision || !draft.current.published) throw Error('Draft changed. Ask again.');
        update(false);
      },
    };
  }, []);
  return <>
    <div className="draft"><strong>Release notes</strong><output data-live={published}>{published ? 'Published' : 'Draft'}</output></div>
    <AssistantPanel actionHost={host} approvals={POLICY} transport={transport} renderMessages={Messages}
      panel={{ branding: true }} changeCards={{ previewOnPhone: false }}
      settings={{ voiceOn: false, allowFiles: false, allowMentions: false, placeholder: 'Publish draft' }} />
  </>;
}

createRoot(document.getElementById('example')!).render(<TryChat />);
