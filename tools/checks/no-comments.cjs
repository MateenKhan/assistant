const { commentRanges } = require('./comment-ranges.cjs');
const { lineOf, readRepoFile, sourceFiles } = require('./repo-files.cjs');

const ALLOWED_MARKERS = ['/// <reference ', '// @ts-expect-error ', '/* @vite-ignore */', '// keep: ', '/* keep: '];

function isAllowed(comment) {
  return ALLOWED_MARKERS.some((marker) => comment.startsWith(marker));
}

function run() {
  const files = sourceFiles();
  const failures = [];
  for (const file of files) {
    const text = readRepoFile(file);
    for (const range of commentRanges(text, file)) {
      const comment = text.slice(range.pos, range.end);
      if (isAllowed(comment)) continue;
      const firstLine = comment.split('\n')[0].trim().slice(0, 80);
      failures.push(`${file}:${lineOf(text, range.pos)} has a comment: ${firstLine}`);
    }
  }
  return { scanned: files.length, failures };
}

module.exports = {
  name: 'no comments in source',
  hint: `Delete the comment. Allowed only when it starts with one of: ${ALLOWED_MARKERS.join(' | ')}`,
  run,
};

if (require.main === module) require('./report.cjs').reportOne(module.exports);
