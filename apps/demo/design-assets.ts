import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const DESIGN = resolve(import.meta.dirname, '../../design');

export function designAssets(): Plugin {
  const assets = new Map<string, string>();
  function register(name: string, type: string) {
    assets.set('design/' + name, type);
  }
  register('index.html', 'text/html');
  register('app.html', 'text/html');
  register('design.png', 'image/png');
  for (const file of readdirSync(resolve(DESIGN, 'previews'))) {
    if (file.endsWith('.svg')) register('previews/' + file, 'image/svg+xml');
  }
  register('lib/htm.js', 'text/javascript');
  register('licences/htm.txt', 'text/plain');
  for (const dir of ['css', 'js']) {
    for (const file of readdirSync(resolve(DESIGN, dir))) {
      if (file.endsWith('.' + dir)) register(dir + '/' + file, dir === 'css' ? 'text/css' : 'text/javascript');
    }
  }
  const contents = (name: string) => readFileSync(resolve(DESIGN, name.slice('design/'.length)));
  return {
    name: 'assistant-design-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.split('?')[0]?.slice(1) ?? '';
        const type = assets.get(name);
        if (!type) return next();
        response.setHeader('Content-Type', type);
        response.end(contents(name));
      });
    },
    generateBundle() {
      for (const fileName of assets.keys()) {
        this.emitFile({ type: 'asset', fileName, source: contents(fileName) });
      }
    },
  };
}
