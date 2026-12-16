const path = require('node:path');
const ts = require('typescript');

function scriptKind(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.tsx') return ts.ScriptKind.TSX;
  if (ext === '.ts') return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function isJsDocKind(kind) {
  return kind >= ts.SyntaxKind.FirstJSDocNode && kind <= ts.SyntaxKind.LastJSDocNode;
}

function scriptCommentRanges(text, file) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const ranges = new Map();
  const visit = (node) => {
    if (isJsDocKind(node.kind)) return;
    const children = node.getChildren(source);
    if (children.length > 0) {
      for (const child of children) visit(child);
      return;
    }
    const start = node.getStart(source);
    const add = (range) => {
      if (range.end <= start && range.pos >= node.pos) ranges.set(range.pos, { pos: range.pos, end: range.end });
    };
    (ts.getLeadingCommentRanges(text, node.pos) || []).forEach(add);
    (ts.getTrailingCommentRanges(text, node.pos) || []).forEach(add);
  };
  visit(source);
  return [...ranges.values()].sort((a, b) => a.pos - b.pos);
}

function cssCommentRanges(text) {
  const ranges = [];
  let quote = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i += 1;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      const end = close < 0 ? text.length : close + 2;
      ranges.push({ pos: i, end });
      i = end - 1;
    }
  }
  return ranges;
}

function commentRanges(text, file) {
  return path.extname(file).toLowerCase() === '.css' ? cssCommentRanges(text) : scriptCommentRanges(text, file);
}

function codeLineCount(text, file) {
  const chars = text.split('');
  for (const range of commentRanges(text, file)) {
    for (let i = range.pos; i < range.end; i += 1) if (chars[i] !== '\n') chars[i] = ' ';
  }
  return chars
    .join('')
    .split('\n')
    .filter((line) => line.trim() !== '').length;
}

module.exports = { commentRanges, codeLineCount };
