{
  const same = (one) => structuredClone(one);
  const diff = (before, after) => {
    const a = (before || '').split('\n'); const b = (after || '').split('\n');
    const grid = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) grid[i][j] = a[i] === b[j] ? grid[i + 1][j + 1] + 1 : Math.max(grid[i + 1][j], grid[i][j + 1]);
    const out = []; let i = 0; let j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ kind: ' ', text: b[j], no: j + 1 }); i += 1; j += 1; }
      else if (i < a.length && (j >= b.length || grid[i + 1][j] >= grid[i][j + 1])) { out.push({ kind: '-', text: a[i], no: '' }); i += 1; }
      else { out.push({ kind: '+', text: b[j], no: j + 1 }); j += 1; }
    }
    return out;
  };
  const changed = (base, files) => [...new Set([...Object.keys(base), ...Object.keys(files)])].filter((name) => base[name] !== files[name]).map((name) => ({ name, kind: base[name] === undefined ? 'New' : files[name] === undefined ? 'Gone' : 'Changed' }));

  const value = (text) => { const plain = text.trim().replace(/^['"]|['"]$/g, ''); return plain !== '' && !Number.isNaN(Number(plain)) ? Number(plain) : plain.toLowerCase(); };
  const tests = { '=': (a, b) => a === b, '!=': (a, b) => a !== b, '<>': (a, b) => a !== b, '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, like: (a, b) => new RegExp('^' + String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i').test(String(a)) };
  const sql = (text, tables) => {
    const read = /^\s*select\s+(.+?)\s+from\s+(\w+)(?:\s+where\s+(.+?))?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?\s*;?\s*$/i.exec(text);
    if (!read) return { error: /^\s*(insert|update|delete|drop|alter)/i.test(text) ? 'Only questions work here. Nothing in the table was changed.' : 'I could not read that. Start with: select name from orders' };
    const table = tables[read[2].toLowerCase()];
    if (!table) return { error: 'There is no table ' + read[2] + '. You have: ' + Object.keys(tables).join(', ') };
    const at = (name) => table.columns.indexOf(name.trim().toLowerCase());
    let rows = table.rows;
    for (const part of read[3] ? read[3].split(/\s+and\s+/i) : []) {
      const cond = /^\s*(\w+)\s*(=|!=|<>|>=|<=|>|<|like)\s*(.+?)\s*$/i.exec(part);
      if (!cond || at(cond[1]) < 0) return { error: 'I could not read: ' + part };
      const test = tests[cond[2].toLowerCase()]; const want = value(cond[3]);
      rows = rows.filter((row) => { const has = row[at(cond[1])]; return test(typeof has === 'string' ? has.toLowerCase() : has, want); });
    }
    if (read[4]) { if (at(read[4]) < 0) return { error: 'There is no column ' + read[4] }; const c = at(read[4]); rows = [...rows].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (/desc/i.test(read[5] || '') ? -1 : 1)); }
    if (read[6]) rows = rows.slice(0, Number(read[6]));
    const wanted = read[1].split(',').map((one) => one.trim());
    const sums = wanted.map((one) => /^(count|sum|avg|max|min)\((\*|\w+)\)$/i.exec(one));
    if (sums.every(Boolean)) {
      const row = sums.map(([, how, of]) => { if (how.toLowerCase() === 'count') return rows.length; const all = rows.map((one) => Number(one[at(of)]) || 0); const sum = all.reduce((a, b) => a + b, 0); return { sum, avg: all.length ? Math.round(sum / all.length) : 0, max: Math.max(...all), min: Math.min(...all) }[how.toLowerCase()]; });
      return { columns: wanted, rows: [row] };
    }
    const columns = read[1].trim() === '*' ? table.columns : wanted;
    const bad = columns.find((one) => at(one) < 0);
    if (bad) return { error: 'There is no column ' + bad + '. You have: ' + table.columns.join(', ') };
    return { columns, rows: rows.map((row) => columns.map((one) => row[at(one)])) };
  };

  const ideas = [['total', 'sum', 'reduce', 'amount', 'price', 'count', 'bill', 'work out', 'add up'], ['pay', 'paid', 'upi', 'qr', 'money', 'amount'], ['menu', 'item', 'coffee', 'drink', 'food'], ['open', 'close', 'hour', 'time', 'timing'], ['heading', 'title', 'fresh'], ['button', 'order', 'press'], ['cart', 'basket', 'row'], ['name', 'shop', 'brand']];
  const search = (text, files, meaning) => {
    const ask = text.trim().toLowerCase(); if (!ask) return [];
    const words = ask.split(/[^\p{L}\p{N}₹]+/u).filter((one) => one.length > 2 && !['where', 'the', 'does', 'what', 'and', 'for', 'how', 'our', 'out'].includes(one));
    const near = [...new Set(ideas.filter((group) => group.some((one) => ask.includes(one))).flat())].filter((one) => !words.includes(one));
    const out = [];
    for (const [name, body] of Object.entries(files)) body.split('\n').forEach((line, i) => {
      const low = (line + ' ' + name).toLowerCase();
      if (!meaning) { if (line.toLowerCase().includes(ask)) out.push({ name, line: i + 1, text: line.trim(), fit: 100 }); return; }
      if (line.trim().length < 6) return;
      const own = line.toLowerCase(); const score = words.filter((one) => own.includes(one)).length * 3 + near.filter((one) => own.includes(one)).length * 2 + words.filter((one) => low.includes(one)).length;
      if (score > 2) out.push({ name, line: i + 1, text: line.trim(), score });
    });
    if (!meaning) return out;
    const top = Math.max(1, ...out.map((one) => one.score));
    return out.sort((a, b) => b.score - a.score).slice(0, 6).map((one) => ({ ...one, fit: Math.round(52 + (one.score / top) * 43) }));
  };
  const colour = (line) => {
    const out = []; const read = /(\/\/.*$)|('[^']*'|"[^"]*"|`[^`]*`)|\b(import|from|export|function|const|return|new|if|else)\b|(\b\d+\b)|(<\/?[A-Za-z]+)/g; let last = 0; let hit;
    while ((hit = read.exec(line))) { if (hit.index > last) out.push(['', line.slice(last, hit.index)]); out.push([hit[1] ? 'c-note' : hit[2] ? 'c-text' : hit[3] ? 'c-word' : hit[4] ? 'c-no' : 'c-tag', hit[0]]); last = hit.index + hit[0].length; }
    if (last < line.length) out.push(['', line.slice(last)]);
    return out;
  };
  const clock = () => new Date().toTimeString().slice(0, 5);
  const rupees = (n) => '₹' + n.toLocaleString('en-IN');
  AP.tools = { same, diff, changed, sql, search, colour, clock, rupees };
}
