const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.resolve(__dirname, '..', '..')
const editor = path.join(root, 'packages', 'assistant', 'src', 'video-editor')
const KEEP = new Set(['main.tsx'])
const EXTS = ['.ts', '.tsx', '.css', '.cts', '.cjs', '.js', '.json']

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

function kebab(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2').toLowerCase()
}
function pascal(s) {
  return s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

function newName(base) {
  if (KEEP.has(base)) return null
  if (base.endsWith('.module.css')) {
    const stem = base.slice(0, -'.module.css'.length)
    const n = kebab(stem) + '.module.css'
    return n === base ? null : n
  }
  if (base.endsWith('.tsx')) {
    if (base.endsWith('.test.tsx') || base.endsWith('.spec.tsx')) return null
    const stem = base.slice(0, -4)
    const n = pascal(stem) + '.tsx'
    return /^[A-Z][A-Za-z0-9]*$/.test(stem) ? null : n
  }
  if (base.endsWith('.ts') && !base.endsWith('.d.ts')) {
    const stem = base.slice(0, -3)
    const n = kebab(stem) + '.ts'
    return n === base ? null : n
  }
  return null
}

const NAME_TABLE = {
  'animate/Animate.module.css': 'animate-view.module.css',
  'components/icons.tsx': 'EditorIcons.tsx',
  'cutting-room/cloud/Cloud.module.css': 'cloud-view.module.css',
  'cutting-room/equaliser/Equaliser.module.css': 'equaliser-view.module.css',
  'cutting-room/plain/Plain.module.css': 'plain-view.module.css',
  'cutting-room/presets/Presets.module.css': 'presets-view.module.css',
  'cutting-room/sheets/Sheets.module.css': 'sheets-view.module.css',
  'cutting-room/ui/icons.tsx': 'CuttingRoomIcons.tsx',
}
const files = walk(editor, [])
const renames = new Map()
const caseOnly = []
const taken = new Set(files.map((f) => f.toLowerCase()))
for (const f of files) {
  const rel = path.relative(editor, f).split(path.sep).join('/')
  const n = NAME_TABLE[rel] || newName(path.basename(f))
  if (!n) continue
  const to = path.join(path.dirname(f), n)
  if (to.toLowerCase() === f.toLowerCase()) caseOnly.push(rel)
  if (to.toLowerCase() !== f.toLowerCase() && taken.has(to.toLowerCase())) throw new Error('collision ' + f + ' -> ' + to)
  renames.set(f, to)
}

if (caseOnly.length) {
  console.error('case-only renames refused:\n' + caseOnly.join('\n'))
  process.exit(1)
}
if (process.env.DRY) {
  console.log([...renames].length + ' renames')
  process.exit(0)
}
const byLower = new Map()
for (const [f, t] of renames) byLower.set(f.toLowerCase(), t)

function resolveTarget(fromFile, spec) {
  const q = spec.search(/[?#]/)
  const clean = q === -1 ? spec : spec.slice(0, q)
  const suffix = q === -1 ? '' : spec.slice(q)
  const abs = path.resolve(path.dirname(fromFile), clean)
  const candidates = [abs, ...EXTS.map((e) => abs + e)]
  for (const c of candidates) {
    const t = byLower.get(c.toLowerCase())
    if (t) {
      const hadExt = c === abs
      const rel = hadExt ? t : t.slice(0, t.length - path.extname(c.slice(abs.length) ? c : t).length)
      return { to: hadExt ? t : stripExt(t, c.slice(abs.length)), suffix }
    }
  }
  return null
}
function stripExt(t, ext) {
  return t.slice(0, t.length - ext.length)
}

const STR = /(['"`])(\.{1,2}\/[^'"`\n]*?)\1/g
let changedLines = 0
const changedFiles = []
const scan = files.filter((f) => /\.(ts|tsx|css|cts|cjs|js)$/.test(f))
const outside = walk(path.join(root, 'packages', 'assistant'), []).filter(
  (f) => !f.startsWith(editor) && !f.includes('node_modules') && !f.includes(path.sep + 'dist' + path.sep) && /\.(ts|tsx|cjs|js|json)$/.test(f),
)
for (const f of [...scan, ...outside]) {
  const src = fs.readFileSync(f, 'utf8')
  const lines = src.split('\n')
  let touched = false
  for (let i = 0; i < lines.length; i++) {
    const out = lines[i].replace(STR, (m, q, spec) => {
      const r = resolveTarget(f, spec)
      if (!r) return m
      let rel = path.relative(path.dirname(f), r.to).split(path.sep).join('/')
      if (!rel.startsWith('.')) rel = './' + rel
      const hasExt = EXTS.includes(path.extname(spec))
      if (!hasExt) rel = rel.replace(/\.(ts|tsx)$/, '')
      return q + rel + r.suffix + q
    })
    if (out !== lines[i]) {
      lines[i] = out
      touched = true
      changedLines++
    }
  }
  if (touched) {
    fs.writeFileSync(f, lines.join('\n'))
    changedFiles.push(f)
  }
}

for (const [f, t] of renames) {
  const tmp = f + '.rename-tmp'
  execFileSync('git', ['mv', f, tmp], { cwd: root })
  execFileSync('git', ['mv', tmp, t], { cwd: root })
}
console.log(JSON.stringify({ renamed: renames.size, importerLinesChanged: changedLines, filesEdited: changedFiles.length }))
fs.writeFileSync(path.join(root, '.ve-renames.txt'), [...renames].map(([a, b]) => a + '\t' + b).join('\n') + '\n' + changedFiles.join('\n'))
