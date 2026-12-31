import '@jugaaadi/assistant/styles.css';
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { SettingsPage } from './SettingsPage';

createRoot(document.getElementById('root')!).render(createElement(SettingsPage));
