const { resetSkipped, skippedCount } = require('./staging.cjs');

function skipNote() {
  const count = skippedCount();
  return count > 0 ? ` [skipped ${count} staged video-editor files]` : '';
}

function runCheck(check) {
  resetSkipped();
  const { scanned, failures } = check.run();
  if (scanned === 0) {
    console.log(`FAIL ${check.name}: setup failure, it scanned no files`);
    return false;
  }
  if (failures.length === 0) {
    console.log(`ok   ${check.name} (${scanned} files)${skipNote()}`);
    return true;
  }
  console.log(`FAIL ${check.name}: ${failures.length} problem(s) in ${scanned} files${skipNote()}`);
  for (const failure of failures) console.log(`     ${failure}`);
  console.log(`     ${check.hint}`);
  return false;
}

function reportOne(check) {
  process.exitCode = runCheck(check) ? 0 : 1;
}

function reportAll(checks) {
  const results = checks.map(runCheck);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}

module.exports = { reportOne, reportAll };
