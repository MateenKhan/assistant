import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const ENTRIES: Record<string, string> = {
  index: 'src/index.ts',
  'usage/index': 'src/usage/index.ts',
  'routing/index': 'src/routing/index.ts',
  'routing/device': 'src/routing/device.ts',
  'routing/settings': 'src/routing/settings.ts',
  'routing/server': 'src/routing/server.ts',
  'chatgpt-plan/index': 'src/chatgpt-plan/index.ts',
  'server/index': 'src/server/index.ts',
  'server/embed-bin': 'src/server/knowledge/embed-bin.ts',
  'files/index': 'src/files/index.ts',
  'compare/index': 'src/compare/index.ts',
  'actions/command-actions': 'src/actions/command-actions.ts',
  'cards/index': 'src/cards/index.ts',
  'pictures/index': 'src/pictures/index.ts',
};

const VIDEO_EDITOR_MODE = 'video-editor';

const VIDEO_EDITOR_ENTRIES: Record<string, string> = {
  'video-editor/index': 'src/video-editor/index.ts',
};

const CSS_FILE_NAMES: Record<string, string> = { [VIDEO_EDITOR_MODE]: 'video-editor' };

const EXTERNAL = /^(react|react-dom|zustand|jose|mediabunny|react-colorful|@jugaaadi\/advance-scroll-input|@jugaaadi\/table|ai|@ai-sdk\/[^/]+|markdown-to-jsx)(\/|$)/;

const NO_INLINE_QUERY = 'no-inline';
const ASSET_URL_IMPORT = /(['"])([^'"\n]+\.(?:woff2?|ttf|otf|js|wasm))\?url\1/g;
const ASSET_META_URL =
  /(?<!Worker\(\s*)new URL\(\s*(['"])(\.{1,2}\/[^'"\n]+\.(?:woff2?|ttf|otf|js|wasm))\1(\s*,\s*import\.meta\.url\s*\))/g;
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/;

function keepAssetsAsFiles(): Plugin {
  return {
    name: 'assistant:keep-assets-as-files',
    enforce: 'pre',
    apply: 'build',
    transform(code, id) {
      const file = id.split('?')[0] ?? '';
      if (file.includes('/node_modules/') || !SOURCE_FILE.test(file)) return null;
      const next = code
        .replace(ASSET_URL_IMPORT, (_match, quote: string, path: string) => `${quote}${path}?url&${NO_INLINE_QUERY}${quote}`)
        .replace(
          ASSET_META_URL,
          (_match, quote: string, path: string, rest: string) => `new URL(${quote}${path}?${NO_INLINE_QUERY}${quote}${rest}`,
        );
      return next === code ? null : { code: next, map: null };
    },
  };
}

const LANGUAGE_FOLDERS: Readonly<Record<string, string>> = {
  chat: 'src/chat-language/languages',
  controls: 'src/ui/languages',
  cards: 'src/cards/languages',
  compare: 'src/compare/languages',
};

function emitLanguageFiles(): Plugin {
  return {
    name: 'assistant:emit-language-files',
    apply: 'build',
    generateBundle() {
      const whole = new Map<string, { strings: Record<string, string> }>();
      for (const [part, folder] of Object.entries(LANGUAGE_FOLDERS)) {
        for (const file of readdirSync(fromHere(folder)).filter((name) => name.endsWith('.json'))) {
          const source = readFileSync(fromHere(`${folder}/${file}`), 'utf8');
          const read = JSON.parse(source) as { strings: Record<string, string> };
          whole.set(file, { ...read, strings: { ...whole.get(file)?.strings, ...read.strings } });
          this.emitFile({ type: 'asset', fileName: `languages/${part}.${file}`, source });
        }
      }
      for (const [file, all] of whole) {
        this.emitFile({ type: 'asset', fileName: `languages/${file}`, source: `${JSON.stringify(all, null, 2)}\n` });
      }
    },
  };
}

function assetFileName(asset: { names: string[] }): string {
  return asset.names.some((name) => name.endsWith('.css')) ? '[name][extname]' : 'assets/[name]-[hash][extname]';
}

function fromHere(relative: string): string {
  return fileURLToPath(new URL(relative, import.meta.url));
}

function isExternal(id: string): boolean {
  return EXTERNAL.test(id) || id.startsWith('node:');
}


export default defineConfig(({ mode }) => {
  const editor = mode === VIDEO_EDITOR_MODE;
  const entries = editor ? VIDEO_EDITOR_ENTRIES : ENTRIES;
  return {
    plugins: [react(), keepAssetsAsFiles(), ...(editor ? [] : [emitLanguageFiles()])],
    base: './',
    worker: {
      format: 'es',
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
    build: {
      emptyOutDir: !editor,
      sourcemap: true,
      lib: {
        entry: Object.fromEntries(Object.entries(entries).map(([name, file]) => [name, fromHere(file)])),
        formats: ['es'],
        fileName: (_format, name) => `${name}.js`,
        cssFileName: CSS_FILE_NAMES[mode] ?? 'styles',
      },
      rollupOptions: {
        external: isExternal,
        output: {
          assetFileNames: assetFileName,
        },
      },
    },
    test: {
      projects: [
        { extends: true, test: { name: 'node', include: ['src/**/*.test.ts'], environment: 'node' } },
        { extends: true, test: { name: 'dom', include: ['src/**/*.test.tsx'], environment: 'jsdom' } },
      ],
    },
  };
});
