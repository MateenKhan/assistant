function runCheck(check) {
  const { scanned, failures } = check.run();
  if (scanned === 0) {
    console.log(`FAIL ${check.name}: setup failure, it scanned no files`);
    return false;
  }
  if (failures.length === 0) {
    console.log(`ok   ${check.name} (${scanned} files)`);
    return true;
  }
  console.log(`FAIL ${check.name}: ${failures.length} problem(s) in ${scanned} files`);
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
