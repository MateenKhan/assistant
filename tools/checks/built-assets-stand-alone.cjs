const fs = require('node:fs');
const path = require('node:path');

const ASSETS = path.resolve(__dirname, '..', '..', 'packages', 'assistant', 'dist', 'assets');
const RELATIVE_IMPORTS = [
  /\bimport\(\s*[`'"](\.{1,2}\/[^`'"]+)/g,
  /(?:^|[;\n}])\s*import\s[^;]*?\bfrom\s*[`'"](\.{1,2}\/[^`'"]+)/g,
  /(?:^|[;\n}])\s*import\s*[`'"](\.{1,2}\/[^`'"]+)/g,
];

function relativeImports(text) {
  return RELATIVE_IMPORTS.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1]));
}

function main() {
  if (!fs.existsSync(ASSETS)) {
    console.error(`built-assets: no build at ${ASSETS}; run the build first`);
    process.exit(1);
  }
  const scripts = fs.readdirSync(ASSETS).filter((name) => name.endsWith('.js'));
  if (scripts.length === 0) {
    console.error('built-assets: the build has no worker or worklet files; the check would prove nothing');
    process.exit(1);
  }
  const problems = scripts.flatMap((name) =>
    relativeImports(fs.readFileSync(path.join(ASSETS, name), 'utf8')).map((target) => `${name} imports ${target}, which a host app never copies`),
  );
  for (const problem of problems) console.error(`built-assets: ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log(`ok   ${scripts.length} built workers and worklets stand alone`);
}

main();
