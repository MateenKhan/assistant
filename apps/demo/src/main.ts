import '@jugaaadi/assistant/styles.css';
import './demo.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BuildProbePage } from './BuildProbePage';
import { LanguageScope } from '../../../packages/assistant/src/language/LanguageScope';
import { CardsPage } from './cards/CardsPage';
import { ADDRESS_LANGUAGE, DEMO_LANGUAGES } from './cards/demo-languages';
import { ChangesSection } from './ChangesSection';
import { ChatPanelPage } from './ChatPanelPage';
import { ChatWindowPage } from './ChatWindowPage';
import { CompareSection } from './CompareSection';
import { DemoPage } from './DemoPage';
import { HomePage } from './HomePage';
import { MessagesSection } from './MessagesSection';
import { MusicComposerPage } from './MusicComposerPage';
import { OwnKeyChatPage } from './OwnKeyChatPage';
import { OwnKeyFilesPage } from './OwnKeyFilesPage';
import { PanelActionsSection } from './PanelActionsSection';
import { PanelSection } from './PanelSection';
import { PanelSourcesSection } from './PanelSourcesSection';
import { SearchSection } from './SearchSection';
import { SettingsSection } from './SettingsSection';
import { VideoEditorPage } from './VideoEditorPage';
import { VoiceSection } from './VoiceSection';

const BUILD_PROBE_PATH = '/build-probe';
const DEMO_TITLE = 'Assistant demo';

const container = document.getElementById('root');
if (!container) throw new Error('The demo page has no #root element.');
const PAGES: Readonly<Record<string, () => JSX.Element>> = { [BUILD_PROBE_PATH]: BuildProbePage, '/cards': CardsPage, '/compare': CompareSection, '/messages': MessagesSection, '/panel': PanelSection, '/panel-sources': PanelSourcesSection,'/search': SearchSection, '/voice': VoiceSection, '/changes': ChangesSection, '/settings': SettingsSection, '/video-editor': VideoEditorPage, '/music-composer': MusicComposerPage, '/panel-actions': PanelActionsSection, '/own-key': OwnKeyChatPage, '/own-key-files': OwnKeyFilesPage, '/chat-window': ChatWindowPage, '/chat-panel': ChatPanelPage, '/primitives': DemoPage };
const demoPage = PAGES[window.location.pathname];
const page = demoPage ?? HomePage;
if (demoPage) {
  document.title = DEMO_TITLE;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', window.location.origin + window.location.pathname);
}
const languages = ADDRESS_LANGUAGE === null ? undefined : DEMO_LANGUAGES[ADDRESS_LANGUAGE];
createRoot(container).render(createElement(LanguageScope, { languages }, createElement(page)));
