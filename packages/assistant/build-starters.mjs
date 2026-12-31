import { readFileSync, writeFileSync } from 'node:fs';

const examples = new URL('../../examples/', import.meta.url);

function files(kind, names) {
  return Object.fromEntries(['package.json', ...names].map(name => [
    name, readFileSync(new URL(kind + '-chat/' + name, examples), 'utf8'),
  ]));
}

const starters = {
  react: files('react', ['index.html', 'Chat.tsx', 'main.ts', 'tsconfig.json']),
  next: files('next', ['app/layout.js', 'app/page.js']),
};

writeFileSync(new URL('./dist/starters.json', import.meta.url), JSON.stringify(starters));
