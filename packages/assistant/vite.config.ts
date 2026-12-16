import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const ENTRIES: Record<string, string> = {
  index: 'src/index.ts',
  'server/index': 'src/server/index.ts',
  'files/index': 'src/files/index.ts',
  'compare/index': 'src/compare/index.ts',
  'pictures/index': 'src/pictures/index.ts',
  'video-editor/index': 'src/video-editor/index.ts',
};

const EXTERNAL = /^(react|react-dom|zustand)(\/|$)/;

function fromHere(relative: string): string {
  return fileURLToPath(new URL(relative, import.meta.url));
}

function isExternal(id: string): boolean {
  return EXTERNAL.test(id) || id.startsWith('node:');
}

export default defineConfig({
  plugins: [react()],
  build: {
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: Object.fromEntries(Object.entries(ENTRIES).map(([name, file]) => [name, fromHere(file)])),
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
      cssFileName: 'styles',
    },
    rollupOptions: {
      external: isExternal,
    },
  },
  test: {
    projects: [
      { extends: true, test: { name: 'node', include: ['src/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'dom', include: ['src/**/*.test.tsx'], environment: 'jsdom' } },
    ],
  },
});
