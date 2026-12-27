const fs = require('node:fs');
const path = require('node:path');
const { readRepoFile, scriptFiles } = require('./repo-files.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const PACKAGE_DIR = 'packages/assistant';
const SOURCE_DIR = `${PACKAGE_DIR}/src/`;
const EDITOR_DIR = `${PACKAGE_DIR}/src/video-editor/`;
// keep: One React-only pane primitive is shared by the separately bundled entry points.
const PANE = SOURCE_DIR + 'use-pane-size';
const FORBIDDEN = /^(three|@react-three\/[^/]+)$/;
const TEST_FILE = /\.test\.tsx?$/;
const SPECIFIERS = [
  /^\s*(?:import|export|\})[^'"\n]*?\bfrom\s*['"]([^'"\n]+)['"]/gm,
  /^\s*import\s*['"]([^'"\n]+)['"]/gm,
  /(?<![\w.-])import\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  /\bnew URL\(\s*['"](\.{1,2}\/[^'"\n]+)['"]\s*,\s*import\.meta\.url/g,
];

function listedPackages() {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, PACKAGE_DIR, 'package.json'), 'utf8'));
  const sections = [manifest.dependencies, manifest.peerDependencies, manifest.devDependencies];
  return new Set(sections.flatMap((section) => Object.keys(section ?? {})));
}

function packageOf(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

function specifiersOf(text) {
  const found = [];
  for (const pattern of SPECIFIERS) for (const match of text.matchAll(pattern)) found.push(match[1].split('?')[0]);
  return found;
}

function resolvedPath(file, specifier) {
  return path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
}

function editorProblem(file, specifier, packages) {
  if (specifier.startsWith('.')) {
    const target = resolvedPath(file, specifier);
    if (target === PANE) return null;
    return target.startsWith(EDITOR_DIR) ? null : `${file} reaches outside the editor: ${specifier}`;
  }
  const name = packageOf(specifier);
  if (FORBIDDEN.test(name)) return `${file} imports ${name}, which the editor must not use`;
  if (specifier.startsWith('node:') && TEST_FILE.test(file)) return null;
  return packages.has(name) ? null : `${file} imports ${specifier}, which is not in ${PACKAGE_DIR}/package.json`;
}

function libraryProblem(file, specifier) {
  if (!specifier.startsWith('.')) return null;
  return resolvedPath(file, specifier).startsWith(EDITOR_DIR) ? `${file} pulls editor code into the library: ${specifier}` : null;
}

function run() {
  const packages = listedPackages();
  const files = scriptFiles().filter((file) => file.startsWith(SOURCE_DIR));
  const failures = [];
  for (const file of files) {
    const inEditor = file.startsWith(EDITOR_DIR);
    for (const specifier of specifiersOf(readRepoFile(file))) {
      if (file === PANE + '.ts' && specifier !== 'react') failures.push(`${file} must depend only on React: ${specifier}`);
      const problem = inEditor ? editorProblem(file, specifier, packages) : libraryProblem(file, specifier);
      if (problem) failures.push(problem);
    }
  }
  return { scanned: files.filter((file) => file.startsWith(EDITOR_DIR)).length, failures };
}

module.exports = {
  name: 'video editor stays inside its folder',
  hint: 'The editor imports only its own files and packages in package.json, never three; the rest of the library never imports the editor.',
  run,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
