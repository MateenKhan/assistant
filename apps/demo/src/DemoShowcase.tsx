import { Icon } from '@jugaaadi/assistant';

const SCREENS = [
  ['board', 'Task board', 'Move a task between columns and follow the work log.'],
  ['map', 'App map', 'Explore how pages, services and data fit together.'],
  ['files', 'Code editor', 'Browse a sample project and open its files.'],
  ['flow', 'Team workflow', 'See how a team of assistants divides the work.'],
] as const;

const PLANNED = [
  ['Connect an AI', 'Add a key, test it and get help if the provider rejects it.'],
  ['Compare two AIs', 'Send one question to two models and read both answers together.'],
  ['Offline and usage limits', 'See what was saved and when you can try again.'],
  ['Voice chat', 'Watch the microphone level as you speak.'],
  ['Video editing', 'Open the Zelva editor to work on a clip.'],
  ['Report a problem', 'Attach a screenshot and choose whether to include logs.'],
  ['Pro billing', 'Pay by UPI or card, download an invoice or cancel a plan.'],
  ['Team sharing', 'Invite a teammate and choose what they can change.'],
  ['Your data', 'Export your work or delete your account.'],
] as const;

export function DemoShowcase() {
  return (
    <>
      <section className="home-section" id="previews" aria-labelledby="preview-heading">
        <div className="home-preview">
          <div>
            <h2 id="preview-heading">Design previews</h2>
            <p className="home-quiet">
              Explore the proposed Assistant workspace on mobile, tablet or desktop.
              The prototype uses sample data. Sign-in and AI responses are simulated.
            </p>
            <a className="home-main-button" href="/design/index.html" data-testid="preview-workspace">
              Open workspace preview <Icon name="open-link" />
            </a>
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
        <details className="home-planned" data-testid="planned-screens">
          <summary data-testid="planned-toggle">Planned workspace screens ({PLANNED.length})</summary>
          <dl>
            {PLANNED.map(([name, idea]) => (
              <div key={name}><dt>{name}</dt><dd>{idea}</dd></div>
            ))}
          </dl>
        </details>
      </section>

      <section className="home-section" id="playground" aria-labelledby="playground-heading">
        <h2 id="playground-heading">Provider playground</h2>
        <p className="home-quiet">
          Connect your own API keys, choose a model and set the order for fallback.
          Sending a prompt makes a real request and may use provider credits.
        </p>
        <a className="home-main-button" href="/providers.html" data-testid="playground-open">
          Open provider playground <Icon name="open-link" />
        </a>
      </section>
    </>
  );
}
