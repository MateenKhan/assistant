const fs = require('node:fs');
const path = require('node:path');

const CONFIG = path.resolve(__dirname, '..', 'video-editor', 'staging.json');

function loadPrefixes() {
  if (!fs.existsSync(CONFIG)) return [];
  const { root, folders } = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  return folders.map((folder) => `${root}/${folder}/`);
}

const PREFIXES = loadPrefixes();
const ONLY_STAGED = process.env.CHECK_STAGED_ONLY === '1';

function isStaged(file) {
  return PREFIXES.some((prefix) => file.startsWith(prefix));
}

let skipped = 0;

function applyStaging(files) {
  const staged = files.filter(isStaged);
  if (ONLY_STAGED) return staged;
  skipped = Math.max(skipped, staged.length);
  return files.filter((file) => !isStaged(file));
}

function resetSkipped() {
  skipped = 0;
}

function skippedCount() {
  return skipped;
}

module.exports = { applyStaging, resetSkipped, skippedCount, isStaged };
