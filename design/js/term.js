{
  const { html, app, live, use, B } = AP; const { useEffect, useRef } = React; const { diff } = AP.tools;
  AP.icons.term = '<path d="M4 6l6 6-6 6M12 18h8"/>';
  const term = (live.term = new AP.Logic());
  term.state = { lines: [['', 'Type a command, or press one below. Type help to see all.']], typed: '', past: [], at: 0 };

  const help = [['git status', 'files you changed'], ['git diff', 'what changed in them'], ['git log', 'saved versions'], ['git branch', 'all branches'], ['git checkout main', 'go to a branch'], ['git commit -m "note"', 'save your changes'], ['git push', 'send to GitHub'], ['ls', 'all files'], ['cat src/home.tsx', 'read a file'], ['pnpm dev', 'start the page'], ['pnpm test', 'run the tests'], ['clear', 'empty this screen']];
  const git = (rest) => {
    const s = app.state; const list = app.changes(); const [what, ...more] = rest.split(/\s+/);
    if (what === 'status') return [['', 'On branch ' + s.branch], ...(list.length ? list.map((one) => ['warn', one.kind.padEnd(9) + one.name]) : [['ok', 'Nothing to save. All files are clean.']])];
    if (what === 'diff') { const some = list.filter((one) => !more[0] || one.name === more[0]); return some.length ? some.flatMap((one) => [['head', one.name], ...diff(s.base[one.name], s.files[one.name]).filter((row) => row.kind !== ' ').map((row) => [row.kind === '+' ? 'ok' : 'bad', row.kind + ' ' + row.text])]) : [['', 'No changes.']]; }
    if (what === 'log') return s.history.map((one) => ['', `${one.id}  ${one.text}  (${one.who}, ${one.at})`]);
    if (what === 'branch' && !more.length) return s.branches.map((one) => [one === s.branch ? 'ok' : '', (one === s.branch ? '* ' : '  ') + one]);
    if (what === 'checkout' || what === 'switch') {
      const fresh = ['-b', '-c'].includes(more[0]); const name = fresh ? more[1] : more[0];
      if (!name) return [['bad', 'Write the name of a branch.']];
      if (fresh && s.branches.includes(name)) return [['bad', 'There is already a branch ' + name]];
      if (!fresh && !s.branches.includes(name)) return [['bad', 'There is no branch ' + name]];
      app.setState({ branch: name, ...(fresh ? { branches: [...s.branches, name] } : {}) }); return [['ok', 'Now on branch ' + name]];
    }
    if (what === 'add') return [['', 'Not needed here. git commit saves every changed file.']];
    if (what === 'commit') { const note = /-m\s+["“']?(.+?)["”']?$/.exec(rest); if (!list.length) return [['', 'Nothing to save.']]; app.save(note ? note[1] : ''); return [['ok', `Saved ${list.length} ${list.length === 1 ? 'file' : 'files'} on ${s.branch}`]]; }
    if (what === 'push') { if (!s.github) return [['warn', 'GitHub is not connected. Connect it on the Git screen first.']]; app.setState({ sent: 0 }); return [['ok', s.sent ? 'Sent to ' + s.github : 'Everything is already on ' + s.github]]; }
    return [['bad', 'This example does not know: git ' + rest]];
  };
  const answer = (text) => {
    const s = app.state; const [word, ...more] = text.split(/\s+/); const rest = more.join(' ');
    if (word === 'help') return help.map(([name, hint]) => ['', name.padEnd(23) + hint]);
    if (word === 'git') return git(rest || 'status');
    if (word === 'ls') { const names = Object.keys(s.files).filter((one) => one.startsWith(rest.replace(/^\.\/?/, ''))); return names.length ? names.map((one) => ['', one]) : [['bad', 'There is no folder ' + rest]]; }
    if (word === 'cat') return s.files[rest] === undefined ? [['bad', rest ? 'There is no file ' + rest : 'Write the name of a file.']] : s.files[rest].split('\n').map((one) => ['', one]);
    if (word === 'pwd') return [['', '/coffee-shop']];
    if (word === 'echo') return [['', rest]];
    if (['pnpm', 'npm'].includes(word)) {
      const job = rest.replace(/^run\s+/, '');
      if (['dev', 'start'].includes(job)) { live.shop.start(); return [['ok', 'Page started on localhost:3000. Open Project running to see it.']]; }
      if (job === 'test') return [['ok', '42 tests passed in 3.1 s']];
      if (['install', 'i'].includes(job)) return [['ok', 'Installed 214 packages in 6.2 s']];
    }
    return [['bad', 'This example does not know: ' + text + '. Type help.']];
  };
  const go = (given) => {
    const text = given.trim(); if (!text) return; const s = term.state; const past = [...s.past, text].slice(-50);
    if (text === 'clear') { term.setState({ lines: [], typed: '', past, at: past.length }); return; }
    const lines = [...s.lines, ['cmd', '$ ' + text], ...answer(text)].slice(-600);
    term.setState({ lines, typed: '', past, at: past.length });
  };

  AP.panels.term = () => {
    const s = use(term); const body = useRef(null);
    useEffect(() => { if (body.current) body.current.scrollTop = body.current.scrollHeight; }, [s.lines]);
    const key = (event) => {
      if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); go(s.typed); }
      const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (by) { event.preventDefault(); const at = Math.max(0, Math.min(s.past.length, s.at + by)); term.setState({ at, typed: s.past[at] || '' }); }
    };
    return html`<div class="sheet dark2"><header><h2>Terminal</h2><${B} icon="git" label="Open Git" go=${() => app.show('git')} /><${B} icon="bin" label="Clear the terminal" go=${() => go('clear')} /><${B} icon="x" label="Close" go=${() => app.close()} /></header><section class="term" aria-label="Terminal"><div class="tlines" ref=${body} role="log" tabIndex="0">${s.lines.map(([kind, text], i) => html`<p key=${i} class=${'t-' + (kind || 'plain')}>${text || ' '}</p>`)}</div><div class="tquick" role="group" aria-label="Ready commands">${['git status', 'git diff', 'git log', 'git branch', 'ls', 'pnpm test', 'help'].map((one) => html`<button type="button" key=${one} onClick=${() => go(one)}>${one}</button>`)}</div><label class="tline"><span>$</span><input id="termline" type="text" aria-label="Command" placeholder="git status" autocomplete="off" autocapitalize="off" spellcheck=${false} value=${s.typed} onChange=${(event) => term.setState({ typed: event.target.value })} onKeyDown=${key} /><${B} icon="up" label="Run the command" go=${() => go(s.typed)} /></label></section></div>`;
  };
  AP.actions.splice(AP.actions.findIndex((one) => one.id === 'git') + 1, 0, { id: 'term', icon: 'term', name: 'Terminal', hint: 'Type commands, git too', ask: 'Open the terminal.', test: /terminal|command line/i, go: (me) => { me.reply('This is the terminal. Type a command like git status, or press one of the ready ones.'); me.show('term'); } });
}
