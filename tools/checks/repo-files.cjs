const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { applyStaging } = require('./staging.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const NUL = String.fromCharCode(0);
const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.css', '.js', '.mjs', '.cjs'];
const SCRIPT_EXTENSIONS = ['.ts', '.tsx', '.js', '.mjs', '.cjs'];

function repoFiles() {
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const unique = [...new Set(listed.split(NUL).filter(Boolean))];
  return applyStaging(unique.filter((file) => fs.existsSync(path.join(ROOT, file))).sort());
}

function trackedFiles() {
  const listed = execFileSync('git', ['ls-files', '--cached', '-z'], { cwd: ROOT, encoding: 'utf8' });
  return applyStaging(listed.split(NUL).filter(Boolean));
}

function hasExtension(file, extensions) {
  return extensions.includes(path.extname(file).toLowerCase());
}

function sourceFiles() {
  return repoFiles().filter((file) => hasExtension(file, SOURCE_EXTENSIONS));
}

function scriptFiles() {
  return repoFiles().filter((file) => hasExtension(file, SCRIPT_EXTENSIONS));
}

function readRepoFile(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function lineOf(text, offset) {
  let line = 1;
  for (let i = 0; i < offset; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

module.exports = { ROOT, repoFiles, trackedFiles, sourceFiles, scriptFiles, readRepoFile, lineOf, hasExtension };
