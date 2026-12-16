import '@airtajal/assistant/styles.css';
import './demo.css';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { DemoPage } from './DemoPage';

const container = document.getElementById('root');
if (!container) throw new Error('The demo page has no #root element.');
createRoot(container).render(createElement(DemoPage));
