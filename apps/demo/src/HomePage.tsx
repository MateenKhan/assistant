import { Icon, IconButton, ThemeScope, Toggle } from '@jugaaadi/assistant';
import { useEffect, useState } from 'react';
import {
  DEMO_PAGES,
  FEEDBACK_URL,
  FREE_PLUGINS,
  GITHUB_URL,
  INSTALL_LINE,
  CHAT_FEATURES,
  NPM_URL, SUPPORT_TEXT, SUPPORT_URL,
  PARTS,
  USE_CASES,
  ZELVA_CHAT_URL,
  ZELVA_SETUP_URL,
  ZELVA_EDITOR_URL,
  ZELVA_URL,
  type Feature,
} from './home-content';
import { DemoShowcase } from './DemoShowcase';
import './home.css';

const COPIED_MS = 1500;

function prefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function Cards({ items, testId }: { items: readonly Feature[]; testId: string }) {
  return (
    <ul className="home-cards" data-testid={testId}>
      {items.map((item) => (
        <li key={item.title} className="home-card">
          <h3>{item.icon && <Icon name={item.icon} />}{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  const [dark, setDark] = useState(prefersDark);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  }, []);

  const copyInstall = (): void => {
    void navigator.clipboard?.writeText(INSTALL_LINE).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_MS);
    });
  };

  return (
    <ThemeScope mode={dark ? 'dark' : 'light'} className="home" data-testid="home">
      <header className="home-bar">
        <span className="home-brand">@jugaaadi/assistant</span>
        <nav className="home-links" aria-label="Project links">
          <a href="#features">Features</a>
          <a href="/settings/" data-testid="home-settings">Settings</a>
          <a href="/guides/" data-testid="home-guides">Guides</a>
          <a href="#previews" data-testid="home-previews">Design previews</a>
          <a href="/providers.html" data-testid="home-providers">Provider playground</a>
          <a href={GITHUB_URL} data-testid="home-github">
            GitHub
          </a>
          <a href={NPM_URL} data-testid="home-npm">
            npm
          </a>
          <a href={FEEDBACK_URL + 'demo'} data-testid="home-feedback">Feedback</a>
          <label className="home-theme">
            <span>Dark</span>
            <Toggle aria-label="Dark theme" data-testid="home-dark" checked={dark} onChange={setDark} />
          </label>
        </nav>
      </header>

      <main className="home-main">
        <section className="home-hero" data-testid="home-hero">
          <div>
            <p className="home-origin">Built by Jugaaadi, used by Jugaaadi, free for all Jugaaadis in the world.
              <a href={ZELVA_URL}>zelva.<strong>jugaaadi</strong>.com</a>
            </p>
            <a className="home-license" href={GITHUB_URL + '/blob/main/LICENSE'} data-testid="home-license">
              <Icon name="check" size={16} /> Free and open source · MIT
            </a>
            <h1>Add AI chat to your React app</h1>
            <p className="home-lead">Answer questions in any language. Show visitors where to click or do it for them with approval.</p>
            <div className="home-install" data-testid="home-install">
              <code>{INSTALL_LINE}</code>
              <IconButton
                icon={copied ? 'check' : 'copy'}
                aria-label={copied ? 'Copied' : 'Copy the install line'}
                data-testid="home-copy-install"
                onPress={copyInstall}
              />
            </div>
            <div className="home-actions">
              <a className="home-main-button" href="/try/" data-testid="home-local">Try without a key <Icon name="open-link" /></a>
              <a className="home-second-button" href={ZELVA_CHAT_URL} data-testid="home-try-zelva">
                <span>Open chat in Zelva</span>
                <Icon name="open-link" />
              </a>
              <a className="home-second-button" href="/build-your-own-ai-assistant/" data-testid="home-setup">
                Plan your integration
              </a>
              <a className="home-second-button" href={GITHUB_URL + '/blob/main/docs/get-started.md'} data-testid="home-read-docs">
                Read the guide
              </a>
            </div>
            <p className="home-quiet">Free to use and change, even for business. AI and hosting may cost extra.</p>
          </div>
          <img className="home-illustration" src="/zelva-chat.png" width="1520" height="740"
            alt="Zelva shows a blue wardrobe and asks before applying the colour" />
        </section>

        <section className="home-section" aria-labelledby="home-new">
          <h2 id="home-new">Top 10 chat features</h2>
          <Cards items={CHAT_FEATURES} testId="home-new-features" />
          <div className="home-actions">
            <a className="home-second-button" href="#features">See all features →</a>
            <a className="home-second-button" href="#previews">Preview future features →</a>
          </div>
        </section>

        <section className="home-section" id="features" aria-labelledby="home-demos">
          <h2 id="home-demos">All features</h2>
          <p className="home-quiet">Explore the library demos. For feedback, attachments and tabs, open Chat window.</p>
          <ul className="home-demos" data-testid="home-demo-pages">
            {DEMO_PAGES.map((page) => (
              <li key={page.path}>
                <a href={page.path}>
                  <strong>{page.name}</strong>
                  <span>{page.text}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="home-actions">
            <a href={GITHUB_URL + '/blob/main/docs/integration.md#all-settings'}>All settings and add-ons</a>
            <a href={ZELVA_SETUP_URL}>Try site permissions and Show me</a>
            <a href="#previews">Future features ↓</a>
          </div>
        </section>

        <section className="home-section" aria-labelledby="recipes">
          <h2 id="recipes">Start with a working example</h2>
          <ul className="home-demos">
            <li><a href="/guides/react-19-ai-chat/"><strong>React 19 + Vite</strong><span>Answer an opening hours question locally.</span></a></li>
            <li><a href="/guides/nextjs-ai-chat-panel/"><strong>Next.js App Router</strong><span>Approve a draft and undo the change.</span></a></li>
            <li><a href="/guides/express-node-ai-assistant/"><strong>Express + Node</strong><span>Connect a signed-in chat to your server.</span></a></li>
            <li><a href="/guides/save-react-chat-history/"><strong>Save chat history</strong><span>Save messages in the background and limit file uploads.</span></a></li>
          </ul>
          <div className="home-actions">
            <a href="/guides/">All integration guides →</a>
            <a href="/llms.txt">Agent reference</a>
            <a href={GITHUB_URL + '/tree/main/plugins/jugaaadi-assistant'}>Claude Code plugin</a>
          </div>
        </section>

        <DemoShowcase />

        <section className="home-section" aria-labelledby="home-zelva" data-testid="home-used-in">
          <h2 id="home-zelva">Built with Jugaaadi Assistant</h2>
          <p>
            We built Assistant for <a href={ZELVA_URL} data-testid="home-origin">zelva.jugaaadi.com</a>.
            People designing a room needed a way to ask questions and change their design without leaving the 3D editor.
            Today, the same library powers Zelva’s chat and can connect to your own app’s guides and actions.
          </p>
          <table className="home-table">
            <thead>
              <tr>
                <th scope="col">Where in Zelva</th>
                <th scope="col">What the assistant does there</th>
              </tr>
            </thead>
            <tbody>
              {USE_CASES.map((row) => (
                <tr key={row.where}>
                  <th scope="row">{row.where}</th>
                  <td>{row.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="home-quiet">
            <a href={ZELVA_CHAT_URL}>Open the designer with chat</a> and try “Create a wardrobe”. The video editor runs at{' '}
            <a href={ZELVA_EDITOR_URL}>zelva.jugaaadi.com/video-editor</a>.
          </p>
        </section>

        <section className="home-section" aria-labelledby="home-parts">
          <h2 id="home-parts">What you get</h2>
          <Cards items={PARTS} testId="home-parts-list" />
        </section>

        <section className="home-section" aria-labelledby="home-plugins">
          <h2 id="home-plugins">More free Jugaaadi plugins</h2>
          <ul className="home-demos" data-testid="home-plugins">
            {FREE_PLUGINS.map(({ path, name, text }) => (
              <li key={path}>
                <a href={path}><strong>{name} ↗</strong><span>{text}</span></a>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-section" aria-labelledby="home-support" data-testid="home-support">
          <h2 id="home-support">Support Jugaaadi</h2>
          <p>
            {SUPPORT_TEXT} <a href={SUPPORT_URL}>Support Jugaaadi</a>.
          </p>
        </section>
      </main>

      <footer className="home-foot">
        <span>MIT licence</span>
        <a href={GITHUB_URL}>GitHub</a>
        <a href={NPM_URL}>npm</a>
        <a href={ZELVA_URL}>Zelva</a>
        <a href={FEEDBACK_URL + 'demo'}>Send feedback</a>
      </footer>
    </ThemeScope>
  );
}
