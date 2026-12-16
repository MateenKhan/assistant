import '@airtajal/assistant/styles.css';
import './demo.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { BuildProbePage } from './BuildProbePage';
import { DemoPage } from './DemoPage';
import { PanelSection } from './PanelSection';

const BUILD_PROBE_PATH = '/build-probe';

const container = document.getElementById('root');
if (!container) throw new Error('The demo page has no #root element.');
const page = window.location.pathname === BUILD_PROBE_PATH ? BuildProbePage : window.location.pathname === '/panel' ? PanelSection : DemoPage;
createRoot(container).render(createElement(page));
