const path = require('node:path');
const { hasExtension, lineOf, readRepoFile, repoFiles, trackedFiles } = require('./repo-files.cjs');

const BINARY_EXTENSIONS = [
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.avif', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp4', '.webm', '.mov', '.mp3', '.wav', '.ogg', '.pdf', '.zip', '.gz', '.wasm',
];

const TOKEN_PATTERNS = [
  { label: 'an Anthropic key', pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { label: 'an OpenAI-style key', pattern: /\bsk-[A-Za-z0-9_-]{20,}/g },
  { label: 'a Google API key', pattern: /\bAIza[0-9A-Za-z_-]{35}/g },
  { label: 'a GitHub token', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}/g },
  { label: 'an npm token', pattern: /\bnpm_[A-Za-z0-9]{36,}/g },
  { label: 'a private key block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];

const ASSIGNED_SECRET =
  /\b([A-Za-z0-9_]*(?:key|token|secret)[A-Za-z0-9_]*)["']?\s*[:=]\s*["'`]([A-Za-z0-9+/=_-]{32,})["'`]/gi;

function looksRandom(value) {
  return /[0-9]/.test(value) && /[A-Za-z]/.test(value);
}

function isEnvFile(file) {
  const base = path.basename(file).toLowerCase();
  return base === '.env' || base.startsWith('.env.');
}

function scanText(file, text) {
  const found = [];
  for (const { label, pattern } of TOKEN_PATTERNS) {
    for (const match of text.matchAll(pattern)) found.push(`${file}:${lineOf(text, match.index)} holds ${label}`);
  }
  for (const match of text.matchAll(ASSIGNED_SECRET)) {
    if (looksRandom(match[2])) found.push(`${file}:${lineOf(text, match.index)} assigns a long token to "${match[1]}"`);
  }
  return found;
}

function run() {
  const failures = [];
  for (const file of trackedFiles()) {
    if (isEnvFile(file)) failures.push(`${file} is an environment file tracked by git`);
  }
  const files = repoFiles().filter((file) => !hasExtension(file, BINARY_EXTENSIONS));
  for (const file of files) failures.push(...scanText(file, readRepoFile(file)));
  return { scanned: files.length, failures };
}

module.exports = {
  name: 'no secrets in the repo',
  hint: 'Keys come only from environment variables on the server or the user\'s own browser store.',
  run,
  scanText,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
