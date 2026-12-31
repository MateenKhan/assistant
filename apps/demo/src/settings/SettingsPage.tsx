import { buildSearchIndex, Icon, searchEntries, ThemeScope, type IconName, type SearchEntry } from '@jugaaadi/assistant';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ProviderLogo } from '../../../../packages/assistant/src/chat/composer/ProviderControl';
import '../home.css';
import './settings.css';

const DOCS = 'https://github.com/MateenKhan/assistant/blob/main/docs/';
const PICKS: [string, IconName, string, string, string, string][] = [
  ['model', 'key', 'AI providers and models', 'Choose the model that answers. Test a key and set which provider to try next if a limit is reached.', '/providers.html', 'OpenAI ChatGPT Claude Gemini DeepSeek change switch routing fallback API key'],
  ['device', 'lock', 'Device fingerprint', 'Recognise a returning guest to avoid giving the same free credits twice. This is off by default.', DOCS + 'usage.md#devices', 'browser privacy visitor fingerprint hardware consent IP MAC'],
  ['credits', 'settings', 'Credits and rewards', 'Set the free allowance, a signup bonus and how many credits to show. Select a currency, exchange rate and model prices on the server.', DOCS + 'usage.md', 'grantOnce estimateAllowance tokensPerCredit rates inputSharePercent budget pricing tokens money'],
  ['approval', 'undo', 'Action approvals', 'Decide which changes need a person to confirm. Keep sensitive actions behind a confirmation in every mode.', '/guides/human-in-the-loop-tool-approvals/', 'approvals approve permissions consent'],
  ['feedback', 'thumb-up', 'Like or dislike', 'Let people rate a reply. Connect your feedback handler to save the rating in your app.', DOCS + 'integration.md', 'thumbs up down vote response callback'],
  ['search', 'search', 'Search and local commands', 'Recognise common requests without a model. Correct small spelling mistakes and protect important words.', DOCS + 'integration.md#configuring-local-action-inputs', 'fuzzy typo actionRecognition protectedWords'],
  ['language', 'mic', 'Language and voice', 'Choose the words people see and how the microphone works. Supply translations for your audience.', DOCS + 'options.md#voice', 'speech multilingual translation dictation'],
  ['files', 'attach', 'Attachments', 'Choose which files people can send. Match the size limit in the browser and on the server.', DOCS + 'options.md#question-box', 'image photo video maxFileBytes'],
];
const featured: SearchEntry[] = PICKS.map(([id, kind, title, detail, href, terms]) => ({ id, kind, title, detail, href, keywords: [terms] }));
const BATCH = 24;

export function SettingsPage() {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(BATCH);
  const [more, setMore] = useState<SearchEntry[]>();
  const [failed, setFailed] = useState(false);
  const edge = useRef<HTMLDivElement>(null);
  const search = query.trim();
  useEffect(() => {
    if (more || failed) return;
    const load = () => import('./catalogue').then(m => setMore(m.catalogue())).catch(() => setFailed(true));
    if (search || !edge.current || !window.IntersectionObserver) { void load(); return; }
    const observer = new IntersectionObserver(([item]) => { if (item?.isIntersecting) { observer.disconnect(); void load(); } });
    observer.observe(edge.current);
    return () => observer.disconnect();
  }, [search, more, failed]);
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);
  const index = useMemo(() => buildSearchIndex([...featured, ...more ?? []]), [more]);
  const found = search ? searchEntries(index, search, limit) : null;
  const rows = found ? found.results.map(hit => hit.item) : index.entries.slice(0, limit);
  const total = found?.total ?? index.entries.length;
  return <ThemeScope data-testid="settings-page" className="home settings-page" mode={window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'}>
    <main className="home-main">
      <nav><a href="/">← Assistant</a> · <a href="/providers.html">Provider playground</a></nav>
      <h1>Assistant settings</h1>
      <label><Icon name="search" /><input type="search" value={query} data-testid="settings-search" aria-label="Search settings"
        onChange={e => { setQuery(e.target.value); setLimit(BATCH); }} placeholder="Search models, credits, voice…" /></label>
      <p role="status">{found ? (more ? total + ' matches' : 'Searching settings…') : 'Start here'}
        {found?.closeSpelling && ' · Closest spelling “' + found.closeSpelling.used + '”'}</p>
      <ul className="home-cards">
        {rows.map(entry => <li key={entry.id} className="home-card" id={entry.id}>
          <small>{entry.path?.[0] ?? 'Quick setup'}</small>
          <h3><Icon name={(entry.kind === 'setting' ? 'settings' : entry.kind) as IconName} />
            <a href={entry.href}>{entry.title}</a>{entry.id === 'feedback' && <Icon name="thumb-down" />}</h3>
          <p>{entry.detail}</p>
          {entry.id === 'device' && <p>Zelva saves a random browser ID. It hashes screen size, colour depth, processor count, touch support, time zone and OS family. The server pairs that hash with the public IP. Browsers do not share a MAC address. Shared devices or changed settings can cause mismatches.</p>}
          {entry.id === 'model' && <div className="settings-brands">{['openai','anthropic','google','deepseek'].map(id => <ProviderLogo key={id} provider={id} />)}</div>}
        </li>)}
      </ul>
      <div ref={edge} />
      {failed && <a href={DOCS + 'options.md'}>Couldn’t load the list. Open all settings on GitHub.</a>}
      {more && !total && <p>Try a shorter word or <a href={DOCS + 'options.md'}>browse the full guide</a>.</p>}
      {total > limit && <button type="button" data-testid="settings-more" aria-label="Show more settings" onClick={() => setLimit(limit + BATCH)}><Icon name="plus" /></button>}
    </main>
  </ThemeScope>;
}
