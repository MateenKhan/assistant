import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import { startStandaloneComposer } from './local-host';
import { StandaloneComposer } from './StandaloneComposer';
import { openTutorialForAddress } from './tutorial-address';

const root = document.getElementById('root');
startStandaloneComposer();
if (root)
  createRoot(root).render(
    <StrictMode>
      <StandaloneComposer />
    </StrictMode>,
  );
openTutorialForAddress(location.pathname);
