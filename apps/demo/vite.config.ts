import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { designAssets } from './design-assets.ts';
import { guidePages } from './guide-pages.ts';
import { testPort } from './test-port.ts';

const port = testPort();

export default defineConfig({
  plugins: [react(), designAssets(), guidePages()],
  build: {
    rolldownOptions: {
      input: ['index.html', 'providers.html', 'settings/index.html', 'try/index.html'].map(page => resolve(import.meta.dirname, page)),
    },
  },
  server: { port, strictPort: true },
  preview: { port, strictPort: true },
});
