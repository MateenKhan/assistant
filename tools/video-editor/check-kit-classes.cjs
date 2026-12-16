const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..', 'packages', 'assistant', 'src', 'video-editor');
const kitPath = process.argv[2] || path.join(root, 'styles', 'kit.module.css');
const kit = fs.readFileSync(kitPath, 'utf8');
const defined = new Set([...kit.replace(/:global\([^)]*\)/g, '').matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
};
walk(root);
let importers = 0;
const missing = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const m = src.match(/import\s+(\w+)\s+from\s+'[^']*styles\/(kit|app)\.module\.css'/);
  if (!m) continue;
  importers++;
  const names = new Set([...src.replace(/^import .*$/gm, '').matchAll(new RegExp('\\b' + m[1] + '\\.([A-Za-z_]\\w*)', 'g'))].map((x) => x[1]));
  console.log(path.relative(root, f), [...names].join(' '));
  for (const n of names) if (!defined.has(n)) missing.push(`${path.relative(root, f)}: ${n}`);
}
if (importers === 0) {
  console.error('no importers found');
  process.exit(1);
}
if (missing.length) {
  console.error('missing from kit:', missing.join(', '));
  process.exit(1);
}
console.log(`ok: ${importers} importers, all classes present`);
