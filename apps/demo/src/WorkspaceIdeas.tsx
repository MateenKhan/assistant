import { Icon, type IconName } from '@jugaaadi/assistant';
import { useState } from 'react';

type Idea = {
  title: string;
  icon: IconName;
  available?: string;
  done?: string;
  pending: string;
  prompt: string;
  options: readonly [string, string][];
};

const IDEAS: readonly [Idea, ...Idea[]] = [
  {
    title: 'Connect an AI', icon: 'key', available: '/providers.html', done: 'Provider setup and key testing',
    pending: 'Connect the provider playground to workspace settings.',
    prompt: 'Choose a sample key to check.',
    options: [['Active key', 'Connected. Choose a model to start.'], ['Expired key', 'Create a new key in your provider account, then test it here.']],
  },
  {
    title: 'Compare replies', icon: 'conversations', available: '/compare', done: 'Side-by-side replies',
    pending: 'Send one workspace question to two models and keep a favourite.',
    prompt: 'Which answer to “How can I save space?” do you prefer?',
    options: [['A · Use sliding doors', 'Kept the first idea in this sample.'], ['B · Add a corner shelf', 'Kept the second idea in this sample.']],
  },
  {
    title: 'Voice chat', icon: 'mic', available: '/voice', done: 'Voice input and playback',
    pending: 'Show the microphone level and transcript inside the workspace.',
    prompt: '▂▅▇▃▅▂  ·  Sample transcript “Find my last project”',
    options: [['Use transcript', 'Draft ready to review.'], ['Discard', 'Draft cleared.']],
  },
  {
    title: 'Video editing', icon: 'video', available: '/video-editor', done: 'Video editor',
    pending: 'Open the editor from a workspace conversation.',
    prompt: 'Walkthrough.mp4  ·  00:12',
    options: [['Split at 5s', 'Clip 1 · 5 seconds     Clip 2 · 7 seconds'], ['Trim last 2s', 'New length · 10 seconds']],
  },
  {
    title: 'Offline and limits', icon: 'refresh',
    pending: 'Show saved drafts and when to retry a request.',
    prompt: '“Summarise this project” is waiting.',
    options: [['Offline', 'Draft saved. Reconnect to send.'], ['Limit reached', 'Draft saved. Try again in 12 minutes.']],
  },
  {
    title: 'Report a problem', icon: 'warning',
    pending: 'Review screenshots and optional logs before sending a report.',
    prompt: 'The preview froze. What should the report include?',
    options: [['Screenshot only', '1 image · no logs'], ['Include logs', '1 image · 1 log to review']],
  },
  {
    title: 'Pro billing', icon: 'coins',
    pending: 'Manage payments, invoices and cancellations in the workspace.',
    prompt: 'Sample Pro subscription',
    options: [['View invoice', 'Sample invoice · paid · 1 seat'], ['Review cancellation', 'Access continues until the end of the billing period.']],
  },
  {
    title: 'Team sharing', icon: 'share',
    pending: 'Invite people and choose what each person can change.',
    prompt: 'How should Sam use this project?',
    options: [['Viewer', 'Sam can read the project.'], ['Editor', 'Sam can read and edit the project.']],
  },
  {
    title: 'Your data', icon: 'lock',
    pending: 'Export workspace data or request account deletion.',
    prompt: 'Sample account · 3 projects · 12 chats',
    options: [['Review export', 'Archive contents · projects, chats and settings'], ['Review deletion', 'This would remove 3 projects and 12 chats. Confirmation required.']],
  },
];

function IdeaPreview({ idea }: { idea: Idea }) {
  const [choice, choose] = useState<number>();
  return (
    <div className="home-concept">
      <strong><Icon name={idea.icon} /> {idea.title}</strong>
      <p>{idea.prompt}</p>
      <div className="home-options">
        {idea.options.map(([label], index) => (
          <button type="button" key={label} aria-pressed={choice === index}
            data-testid={'idea-option-' + index} onClick={() => choose(index)}>{label}</button>
        ))}
      </div>
      <p role="status">{choice === undefined ? 'Choose an option to preview the result.' : idea.options[choice]?.[1]}</p>
    </div>
  );
}

export function WorkspaceIdeas() {
  const [idea, select] = useState<Idea>(IDEAS[0]);
  return (
    <section className="home-planned" aria-labelledby="ideas-title" data-testid="planned-screens">
      <h3 id="ideas-title">Workspace ideas ({IDEAS.length})</h3>
      <p className="home-quiet">Sample data only. These previews do not send requests, record audio or change accounts.</p>
      <div className="home-ideas">
        <div className="home-options" role="group" aria-label="Choose a design">
          {IDEAS.map(item => (
            <button type="button" key={item.title} aria-pressed={item === idea} data-testid={'idea-' + item.icon}
              onClick={() => select(item)}><Icon name={item.icon} size={16} />{item.title}
              {item.done && <span className="home-done">✓ Done</span>}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <IdeaPreview key={idea.title} idea={idea} />
          {idea.done && <p><strong className="home-done">✓ Done in the library</strong> · <a href={idea.available}>{idea.done} ↗</a></p>}
          <p><strong>Pending in the workspace</strong> · {idea.pending}</p>
        </div>
      </div>
    </section>
  );
}
