import '@airtajal/assistant/styles.css';
import './demo.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BuildProbePage } from './BuildProbePage';
import { ChangesSection } from './ChangesSection';
import { CompareSection } from './CompareSection';
import { DemoPage } from './DemoPage';
import { MessagesSection } from './MessagesSection';
import { PanelActionsSection } from './PanelActionsSection';
import { PanelSection } from './PanelSection';
import { SearchSection } from './SearchSection';
import { SettingsSection } from './SettingsSection';
import { VoiceSection } from './VoiceSection';

const BUILD_PROBE_PATH = '/build-probe';

const container = document.getElementById('root');
if (!container) throw new Error('The demo page has no #root element.');
const PAGES: Readonly<Record<string, () => JSX.Element>> = { [BUILD_PROBE_PATH]: BuildProbePage, '/compare': CompareSection, '/messages': MessagesSection, '/panel': PanelSection, '/panel-actions': PanelActionsSection, '/search': SearchSection, '/voice': VoiceSection, '/changes': ChangesSection, '/settings': SettingsSection };
const page = PAGES[window.location.pathname] ?? DemoPage;
createRoot(container).render(createElement(page));
