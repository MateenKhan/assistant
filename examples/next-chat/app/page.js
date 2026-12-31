'use client';

import { useMemo, useRef, useState } from 'react';
import { AssistantPanel } from '@jugaaadi/assistant';

const approvals = {
  rules: [{ id: 'publish', label: 'Publish draft', level: 'always' }],
  resolve: () => null,
};

export default function Page() {
  const [published, setPublished] = useState(false);
  const revision = useRef(0);
  const transport = useMemo(() => ({
    async *send(messages) {
      if (messages.at(-1)?.content.trim().toLowerCase() === 'publish draft' && revision.current % 2 === 0) {
        yield { type: 'proposal', proposal: {
          changes: [{ id: 'draft', label: 'Draft status', action: 'publish', args: { revision: revision.current }, before: 'Draft', after: 'Published' }],
          assumptions: [], openQuestions: [], understoodWithoutAI: true,
        } };
      } else {
        yield { type: 'text', delta: revision.current % 2 ? 'Already published. You can undo this change.' : 'Try “Publish draft”.' };
      }
      yield { type: 'done' };
    },
  }), []);
  const host = useMemo(() => ({
    async apply(change) {
      if (change.action !== 'publish' || revision.current !== change.args.revision || revision.current % 2) throw Error('Draft changed.');
      setPublished(true);
      return ++revision.current;
    },
    async undo(token) {
      if (revision.current !== token) throw Error('Draft changed.');
      revision.current++;
      setPublished(false);
    },
  }), []);
  return <main>
    <h1>{published ? 'Published' : 'Draft'}</h1>
    <p>Type “Publish draft” and review the change. Only this tab changes.</p>
    <AssistantPanel transport={transport} actionHost={host} approvals={approvals} settings={{ voiceOn: false }}
      renderMessages={({ messages, renderChanges }) => messages.map(m =>
        <div key={m.id}>{m.proposal ? renderChanges(m) : <p>{m.content}</p>}</div>)} />
  </main>;
}
