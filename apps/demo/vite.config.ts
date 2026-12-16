import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { testPort } from './test-port.ts';

const port = testPort();

export default defineConfig({
  plugins: [react()],
  server: { port, strictPort: true },
  preview: { port, strictPort: true },
});
