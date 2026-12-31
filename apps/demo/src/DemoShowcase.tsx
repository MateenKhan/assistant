import { Icon } from '@jugaaadi/assistant';

import { ChatRoadmap } from './ChatRoadmap';
import { WorkspaceIdeas } from './WorkspaceIdeas';

const SCREENS = [
  ['board', 'Task board', 'Move a task between columns and follow the work log.'],
  ['map', 'App map', 'Explore how pages, services and data fit together.'],
  ['files', 'Code editor', 'Browse a sample project and open its files.'],
  ['flow', 'Team workflow', 'See how a team of assistants divides the work.'],
] as const;

export function DemoShowcase() {
  return (
    <>
      <section className="home-section" id="previews" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Future features</h2>
        <p className="home-quiet">Six chat designs we’re planning. Open any image to see it full size.</p>
        <ChatRoadmap />
        <div className="home-preview">
          <div>
            <h3>Workspace preview</h3>
            <p className="home-quiet">
              Explore the proposed Assistant workspace on mobile, tablet or desktop.
              The prototype uses sample data. Sign-in and AI responses are simulated.
            </p>
            <a className="home-main-button" href="/design/index.html" data-testid="preview-workspace">
              Open workspace preview <Icon name="open-link" />
            </a>
            <p><a href="/design/index.html?screen=all">Search designs by status →</a></p>
          </div>
          <img src="/design/design.png" width="1500" height="960" loading="lazy"
            alt="Workspace prototype showing a task board above the activity log" />
        </div>
        <ul className="home-demos" data-testid="preview-screens">
          {SCREENS.map(([screen, label, hint]) => (
            <li key={screen}>
              <a href={'/design/index.html?screen=' + screen} data-testid={'preview-' + screen}>
                <strong>{label}</strong>
                <span>{hint}</span>
              </a>
            </li>
          ))}
        </ul>
        <WorkspaceIdeas />
      </section>

      <section className="home-section" id="playground" aria-labelledby="playground-heading">
        <h2 id="playground-heading">Provider playground</h2>
        <p className="home-quiet">
          Get and save keys for two free-tier providers. If one hits a limit before replying, Assistant tries the next.
          Check prices and set spending limits before sending a real prompt.
        </p>
        <a className="home-main-button" href="/providers.html" data-testid="playground-open">
          Set up free AI models <Icon name="open-link" />
        </a>
      </section>
    </>
  );
}
