const { lineOf, readRepoFile, scriptFiles } = require('./repo-files.cjs');

const ENV_FILE = 'packages/assistant/src/server/env.ts';
const PROVIDER_KEYS = ['GOOGLE_GENERATIVE_AI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'DEEPSEEK_API_KEY'];
const KEY_LIKE = /(?:API_KEY|_KEY|_TOKEN|_SECRET)$/;

const NAMED_READ = /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g;
const BRACKET_READ = /process\.env\s*\[/g;
const WHOLE_ENV = /process\.env(?![\w.$[])/g;
const BROWSER_READ = /import\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g;

function isKeyName(name) {
  return PROVIDER_KEYS.includes(name) || KEY_LIKE.test(name);
}

function scanFile(file, text) {
  const failures = [];
  const keyReads = [];
  for (const match of text.matchAll(NAMED_READ)) {
    if (!isKeyName(match[1])) continue;
    if (file === ENV_FILE) keyReads.push(match[1]);
    else failures.push(`${file}:${lineOf(text, match.index)} reads ${match[1]}; keys are read only in ${ENV_FILE}`);
  }
  for (const match of text.matchAll(BRACKET_READ)) {
    failures.push(`${file}:${lineOf(text, match.index)} reads the environment by a computed name`);
  }
  for (const match of text.matchAll(WHOLE_ENV)) {
    failures.push(`${file}:${lineOf(text, match.index)} passes the whole environment object around`);
  }
  for (const match of text.matchAll(BROWSER_READ)) {
    if (isKeyName(match[1])) failures.push(`${file}:${lineOf(text, match.index)} puts ${match[1]} into a browser bundle`);
  }
  if (file === ENV_FILE && /console\./.test(text)) failures.push(`${ENV_FILE} prints to the console`);
  return { failures, keyReads };
}

function run() {
  const files = scriptFiles();
  const failures = [];
  let envReads = null;
  for (const file of files) {
    const result = scanFile(file, readRepoFile(file));
    failures.push(...result.failures);
    if (file === ENV_FILE) envReads = result.keyReads;
  }
  if (envReads === null) {
    failures.push(`setup failure: ${ENV_FILE} is missing, so the check has nothing to anchor on`);
  } else {
    for (const name of PROVIDER_KEYS) {
      if (!envReads.includes(name)) failures.push(`setup failure: ${ENV_FILE} does not read process.env.${name}`);
    }
  }
  return { scanned: files.length, failures };
}

module.exports = {
  name: 'provider keys only from the environment',
  hint: `Read a key only as process.env.<NAME> inside ${ENV_FILE}, and hand out only whether it is set.`,
  run,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
