const { codeLineCount } = require('./comment-ranges.cjs');
const { readRepoFile, sourceFiles } = require('./repo-files.cjs');

const MAX_CODE_LINES = 2000;

function run() {
  const files = sourceFiles();
  const failures = [];
  for (const file of files) {
    const lines = codeLineCount(readRepoFile(file), file);
    if (lines > MAX_CODE_LINES) failures.push(`${file} has ${lines} code lines, over the ${MAX_CODE_LINES} limit`);
  }
  return { scanned: files.length, failures };
}

module.exports = {
  name: `no source file over ${MAX_CODE_LINES} code lines`,
  hint: 'Split the file by job. Aim for 500 code lines.',
  run,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
