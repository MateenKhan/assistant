const path = require('node:path');
const { repoFiles } = require('./repo-files.cjs');

const KEBAB_SEGMENT = '[a-z0-9]+(?:-[a-z0-9]+)*';
const KEBAB_FILE = new RegExp(`^${KEBAB_SEGMENT}(?:\\.${KEBAB_SEGMENT})*$`);
const KEBAB_DIRECTORY = new RegExp(`^${KEBAB_SEGMENT}$`);
const PASCAL_COMPONENT = /^[A-Z][A-Za-z0-9]*\.tsx$/;
const TEST_FILE = /\.(?:test|spec)\.tsx?$/;
const UPPER_DOC = /^[A-Z][A-Z0-9-]*(?:\.md)?$/;
const DOTFILE = /^\.[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

function fileNameProblem(name) {
  if (DOTFILE.test(name) || UPPER_DOC.test(name)) return null;
  if (name.endsWith('.tsx') && !TEST_FILE.test(name)) {
    return PASCAL_COMPONENT.test(name) ? null : 'a component file must be PascalCase, like ChatPanel.tsx';
  }
  return KEBAB_FILE.test(name) ? null : 'must be kebab-case, like chat-store.ts';
}

function directoryProblem(name) {
  if (name.startsWith('.')) return DOTFILE.test(name) ? null : 'must be kebab-case after the dot';
  return KEBAB_DIRECTORY.test(name) ? null : 'a folder must be kebab-case';
}

function run() {
  const files = repoFiles();
  const failures = [];
  const seenDirectories = new Set();
  for (const file of files) {
    const parts = file.split('/');
    const name = parts.pop();
    let prefix = '';
    for (const part of parts) {
      prefix = prefix ? `${prefix}/${part}` : part;
      if (seenDirectories.has(prefix)) continue;
      seenDirectories.add(prefix);
      const problem = directoryProblem(part);
      if (problem) failures.push(`${prefix}/ ${problem}`);
    }
    const problem = fileNameProblem(name);
    if (problem) failures.push(`${file}: ${path.basename(file)} ${problem}`);
  }
  return { scanned: files.length, failures };
}

module.exports = {
  name: 'file naming',
  hint: 'PascalCase .tsx for components; kebab-case for every other file, test file and folder.',
  run,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
