#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

function detect() {
  if (!existsSync('package.json')) return 'react';
  const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  return dependencies?.next || devDependencies?.next ? 'next' : 'react';
}

function main([command, option, ...extra]) {
  if (command !== 'init' || extra.length || (option && !['--react', '--next'].includes(option))) {
    console.log('Usage: npx @jugaaadi/assistant init [--react | --next]');
    if (command && command !== '--help') process.exitCode = 1;
    return;
  }
  const kind = option?.slice(2) ?? detect();
  const files = JSON.parse(readFileSync(new URL('./dist/starters.json', import.meta.url), 'utf8'))[kind];
  const folder = 'jugaaadi-chat';
  mkdirSync(folder);
  for (const [name, contents] of Object.entries(files)) {
    const path = join(folder, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents, { flag: 'wx' });
  }
  console.log('Created a local ' + (kind === 'next' ? 'Next.js' : 'React + Vite') + ' example. No key required.');
  console.log('cd jugaaadi-chat\nnpm install\nnpm run dev');
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.code === 'EEXIST'
    ? 'A starter path already exists. Nothing was overwritten. Choose another directory.'
    : 'Could not create the starter. Check the current folder and package.json.');
  process.exitCode = 1;
}
