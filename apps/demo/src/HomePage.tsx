import { Icon, IconButton, ThemeScope, Toggle } from '@jugaaadi/assistant';
import { useState } from 'react';
import {
  DEMO_PAGES,
  GITHUB_URL,
  INSTALL_LINE,
  NEW_FEATURES,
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
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function HomePage() {
  const [dark, setDark] = useState(prefersDark);
  const [copied, setCopied] = useState(false);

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
          <a href="#previews" data-testid="home-previews">Design previews</a>
          <a href="/providers.html" data-testid="home-providers">Provider playground</a>
          <a href={GITHUB_URL} data-testid="home-github">
            GitHub
          </a>
          <a href={NPM_URL} data-testid="home-npm">
            npm
          </a>
          <label className="home-theme">
            <span>Dark</span>
            <Toggle aria-label="Dark theme" data-testid="home-dark" checked={dark} onChange={setDark} />
          </label>
        </nav>
      </header>

      <main className="home-main">
        <section className="home-hero" data-testid="home-hero">
          <h1>An AI assistant inside your React app</h1>
          <p className="home-lead">
            Let visitors ask questions in their own language and take action on your website. Try the live chat
            we built for Zelva or follow the walkthrough with sample data and no API key.
          </p>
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
            <a className="home-main-button" href={ZELVA_CHAT_URL} data-testid="home-try-zelva">
              <span>Open chat in Zelva</span>
              <Icon name="open-link" />
            </a>
            <a className="home-second-button" href={ZELVA_SETUP_URL} data-testid="home-setup">
              Try the six-step walkthrough
            </a>
            <a className="home-second-button" href={GITHUB_URL} data-testid="home-read-docs">
              Read the docs
            </a>
          </div>
        </section>

        <DemoShowcase />

        <section className="home-section" aria-labelledby="home-zelva" data-testid="home-used-in">
          <h2 id="home-zelva">Used in Zelva</h2>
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

        <section className="home-section" aria-labelledby="home-new">
          <h2 id="home-new">What is new</h2>
          <p className="home-quiet">Each part is off until you switch it on, so an app that changes nothing keeps the chat it has.</p>
          <Cards items={NEW_FEATURES} testId="home-new-features" />
        </section>

        <section className="home-section" aria-labelledby="home-parts">
          <h2 id="home-parts">What you get</h2>
          <Cards items={PARTS} testId="home-parts-list" />
        </section>

        <section className="home-section" aria-labelledby="home-demos">
          <h2 id="home-demos">Demo pages</h2>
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
      </footer>
    </ThemeScope>
  );
}
