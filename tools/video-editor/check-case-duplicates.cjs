const { execFileSync } = require('child_process')
const out = execFileSync('git', ['ls-files', 'packages/assistant/src/video-editor'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean)
const seen = new Map()
const dup = []
for (const p of out) {
  const k = p.toLowerCase()
  if (seen.has(k)) dup.push(seen.get(k) + ' | ' + p)
  else seen.set(k, p)
}
if (!out.length) { console.error('no files listed'); process.exit(2) }
if (dup.length) { console.error('case duplicates:\n' + dup.join('\n')); process.exit(1) }
console.log('ok ' + out.length + ' paths, no case duplicates')
