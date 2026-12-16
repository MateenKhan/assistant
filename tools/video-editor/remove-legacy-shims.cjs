const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../packages/assistant/src/video-editor');
const LEGACY = path.join(ROOT, 'animate', 'legacy');
const EXTS = ['.ts', '.tsx', '.js', '.jsx', '.css'];
const apply = process.argv.includes('--apply');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function resolveFile(base) {
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  for (const x of EXTS) if (fs.existsSync(base + x)) return base + x;
  for (const x of EXTS) {
    const i = path.join(base, 'index' + x);
    if (fs.existsSync(i)) return i;
  }
  return null;
}

const STAR = /^\s*export\s+\*\s+from\s+'([^']+)';?\s*$/;
const NAMED = /^\s*export\s+\{([^}]*)\}\s+from\s+'([^']+)';?\s*$/;
const DEFAULT = /^\s*export\s+\{\s*default\s*\}\s+from\s+'([^']+)';?\s*$/;

const shims = new Map();
const kept = [];
for (const file of walk(LEGACY)) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  let target = null;
  let pure = lines.length === 1;
  if (pure) {
    const m = lines[0].match(STAR) || lines[0].match(DEFAULT) || lines[0].match(NAMED);
    if (!m) pure = false;
    else {
      const spec = m[m.length - 1];
      const names = m.length === 3 ? m[1] : '';
      if (/\bas\b/.test(names)) pure = false;
      else target = spec;
    }
  }
  if (!pure) {
    kept.push(file);
    continue;
  }
  shims.set(file, { spec: target });
}

function realOf(file, seen = new Set()) {
  if (!shims.has(file)) return file;
  if (seen.has(file)) return null;
  seen.add(file);
  const t = resolveFile(path.resolve(path.dirname(file), shims.get(file).spec));
  if (!t) return null;
  return realOf(t, seen);
}

const real = new Map();
for (const f of shims.keys()) {
  const r = realOf(f);
  if (r) real.set(f, r);
  else kept.push(f);
}

function specFor(fromFile, target, originalSpec) {
  let rel = path.relative(path.dirname(fromFile), target).split(path.sep).join('/');
  const hasExt = /\.(ts|tsx|js|jsx|css)$/.test(originalSpec);
  if (!/\.css$/.test(target) && !hasExt) rel = rel.replace(/\.(ts|tsx|js|jsx)$/, '');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

const SPEC_RE = /((?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|new\s+URL\(\s*)['"])(\.{1,2}\/[^'"]+)(['"])/g;
let changed = 0;
const files = walk(ROOT).filter((f) => /\.(ts|tsx|js|jsx|css)$/.test(f) && !shims.has(f));
const unresolved = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const out = src.replace(SPEC_RE, (all, pre, spec, q) => {
    const t = resolveFile(path.resolve(path.dirname(f), spec));
    if (!t || !shims.has(t)) return all;
    const r = real.get(t);
    if (!r) {
      unresolved.push(f + ' -> ' + spec);
      return all;
    }
    changed++;
    return pre + specFor(f, r, spec) + q;
  });
  if (out !== src && apply) fs.writeFileSync(f, out);
}

let removed = 0;
if (apply) {
  for (const f of real.keys()) {
    fs.unlinkSync(f);
    removed++;
  }
}
console.log(JSON.stringify({ shims: shims.size, resolved: real.size, kept, importerLinesChanged: changed, unresolved, removed, apply }, null, 1));
