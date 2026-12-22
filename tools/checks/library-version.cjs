const { readRepoFile } = require('./repo-files.cjs');

const PACKAGE_FILE = 'packages/assistant/package.json';
const VERSION_FILE = 'packages/assistant/src/library-version.ts';
const DECLARED = /LIBRARY_VERSION = '([^']+)'/;

function compare(packageText, versionText) {
  const wanted = JSON.parse(packageText).version;
  const found = DECLARED.exec(versionText)?.[1];
  return found === wanted ? [] : [`${VERSION_FILE} says ${found ?? 'nothing'}, ${PACKAGE_FILE} says ${wanted}`];
}

function run() {
  return { scanned: 2, failures: compare(readRepoFile(PACKAGE_FILE), readRepoFile(VERSION_FILE)) };
}

module.exports = {
  name: 'library version constant matches package.json',
  hint: 'Set LIBRARY_VERSION in src/library-version.ts to the version in package.json.',
  run,
  compare,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
