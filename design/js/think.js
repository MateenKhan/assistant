{
  const { rupees } = AP.tools; const D = AP.data;
  const shop = AP.live.shop; const board = AP.live.board;
  const starting = (app, text, then) => app.reply(text, { kind: 'start', then }, 'code');
  const run = (app) => { if (app.state.panel === 'run' && shop.state.status === 'running') { app.reply('It is already running. Use it like the real page: press the order button and watch the log.'); return; } starting(app, 'I found it in your folder. I am starting it now.'); };
  const team = (app, text) => app.need('A team of AIs can do this together.', () => {
    if (!/online orders|payment|menu pictures/i.test(text)) board.split(text);
    app.reply('That is a big job, so three AIs work on it together. I lead and join the parts.', { kind: 'team' }, 'code');
  });
  const fixTotal = (app) => {
    const name = 'src/order.tsx'; const now = app.state.files[name];
    if (!now.includes('cart.length * 60')) { app.reply('The total is already right. It adds price × count for every item.', { kind: 'go', to: 'files', label: 'See the code', more: { file: name } }); return; }
    app.write(name, now.replace('cart.length * 60', 'cart.reduce((sum, item) => sum + item.price * item.count, 0)'));
    app.reply('Found it. The page counted items, not price and count. The green line is new.', { kind: 'diff', name, before: '  const total = cart.length * 60;', after: '  const total = cart.reduce((sum, item) => sum + item.price * item.count, 0);' }, 'code');
    if (app.state.size !== 'phone') app.see(name, 6);
  };
  const save = (app) => app.need('I can save your work to GitHub.', () => {
    const list = app.changes(); const send = () => { if (app.save()) app.reply('Done. ' + list.length + (list.length === 1 ? ' file is' : ' files are') + ' saved and sent to **asha/coffee-shop**.', { kind: 'go', to: 'git', label: 'See the history' }); };
    if (!app.state.github) { app.reply('Which project on GitHub shall I use?', { kind: 'buttons', list: [['asha/coffee-shop', true], ['Make a new one', false]], then: () => { app.setState({ github: 'asha/coffee-shop' }); app.toast('GitHub is connected'); if (list.length) send(); else app.reply('It is connected. There is nothing to send yet.'); } }); return; }
    if (!list.length) { app.reply('Everything is already saved. No file has changed.', { kind: 'go', to: 'git', label: 'Open Git' }); return; }
    app.reply(list.length + (list.length === 1 ? ' file is changed: ' : ' files are changed: ') + list.map((one) => one.name).join(', ') + '. Shall I save and send it?', { kind: 'buttons', list: [['Save and send', true], ['Show me first', false]], then: (word) => { if (word === 'Save and send') send(); else app.show('git'); } });
  });
  const opened = (panel, text) => (app) => { app.reply(text); app.show(panel); };

  AP.actions = [
    { id: 'run', icon: 'play', name: 'Run my project', hint: 'See it live, with its log', ask: 'Open my coffee shop project and run it.', test: /\b(run|start|open|show)\b.*\b(project|page|app|shop|site|website)\b|^run\b/i, go: run },
    { id: 'inspect', icon: 'cursor', name: 'Inspect', hint: 'Press a part and change it', ask: 'I want to change some parts myself.', test: /inspect|change.*(part|myself)/i, go: (app) => { app.reply('Inspect is on. Press any part of the page and change it, or tell me here, like: make the button green.'); shop.setState({ inspect: true, sel: 'order', status: 'running' }); app.show('run'); } },
    { id: 'draw', icon: 'pen', name: 'Draw on a picture', hint: 'Mark what to change', ask: 'Let me draw on a picture of the page.', test: /\bdraw|mark (it|the)|screenshot/i, go: opened('draw', 'Here is a picture of your page. Draw on it, write a word if you like, then send it to me.') },
    { id: 'make', icon: 'grid', name: 'Templates', hint: 'Start from a ready app', ask: 'Make a web page for my coffee shop.', test: /template|\b(make|build|create|need|want)\b.*\b(web ?page|website|site|web ?app|booking|page for|app for|shop page)\b/i, go: (app) => app.reply('Nice. Which one is closest to what you want? You can change everything later.', { kind: 'templates' }, 'code') },
    { id: 'team', icon: 'swarm', name: 'Team of AIs', hint: 'Give one big job', ask: 'Add online orders, UPI payment and new menu pictures. Check everything at the end.', test: /online orders|\bteam of\b|\bswarm|big job|everything at the end/i, go: team },
    { id: 'board', icon: 'lanes', name: 'Board', hint: 'Tasks in lanes, drag them', ask: 'Show me the board.', test: /\bboard\b|\btasks?\b|\blanes?\b/i, go: (app) => app.need('The board shows what each AI does.', () => { app.reply('This is the board. Drag a card to another lane, press it to see its definition, or give a new task.'); app.show('board'); }) },
    { id: 'flow', icon: 'flow', name: 'Workflow', hint: 'Drag steps, join them, set retries', ask: 'Show me the workflow.', test: /work ?flow|\bretr(y|ies)\b|\bsteps\b/i, go: opened('flow', 'This is the path of every task. Drag steps in, pull lines between them, then press Test run.') },
    { id: 'files', icon: 'code', name: 'Files and code', hint: 'Read, change, undo', ask: 'The total is wrong when someone takes two coffees. Fix it.', test: /\b(files?|code)\b/i, go: opened('files', 'Here are your files. Press Edit to change one, or ask me to do it.') },
    { id: 'find', icon: 'search', name: 'Search the code', hint: 'By words or by meaning', ask: 'Where do we work out the total?', test: /^(where|find|search)\b(?!.*\blogs?\b)/i, go: (app, text) => { const hits = app.lookFor(text); const [one, two] = hits; app.reply(one ? `In **${one.name}**, line ${one.line}.` + (two ? ` **${two.name}** fits too.` : '') + ' I read ' + hits.length + ' places, not the whole project.' : 'I found nothing close to that.', null, 'search'); app.show('find'); } },
    { id: 'git', icon: 'git', name: 'Git', hint: 'Changes, branches, history', ask: 'Save my work to GitHub.', test: /github|\bgit\b|save (my|this|the) (work|page|project)|\bcommit\b|\bpush\b/i, go: (app, text) => (/^show|^open|history|branch/i.test(text) ? opened('git', 'These are your changes, branches and history.')(app) : save(app)) },
    { id: 'data', icon: 'list', name: 'Database', hint: 'Tables and questions in SQL', ask: 'Who has not paid yet?', test: /not paid|database|\bsql\b|\btables?\b|customers?/i, go: (app) => { app.question("select name, number, amount from orders where paid = 'no'"); const { rows } = app.state.result; app.reply(rows.length ? rows.length + (rows.length === 1 ? ' person: ' : ' people: ') + rows.map(([name, no, amount]) => `**${name}**, order ${no}, ${rupees(amount)}`).join('; ') + '. I only read the table, I changed nothing.' : 'Everyone has paid.'); app.show('data', { table: 'orders' }); } },
    { id: 'map', icon: 'plug', name: 'Map of the app', hint: 'Boxes, links, make the code', ask: 'Add a WhatsApp bill after the payment.', test: /\bmap\b|whatsapp|\bboxes\b/i, go: (app, text) => { if (/whatsapp/i.test(text) && !app.state.boxes.some((one) => one.id === 'whatsapp')) { app.setState((s) => ({ boxes: [...s.boxes, { id: 'whatsapp', name: 'WhatsApp', hint: 'Sends the bill', x: 50, y: 72 }], lines: [...s.lines, ['server', 'whatsapp']] })); app.reply('I added a box and joined it to the server. It is only a plan now. Shall I make the code?', { kind: 'buttons', list: [['Make the code', true], ['Take it back', false]], then: (word) => { if (word === 'Make the code') AP.makeCode(app, 'whatsapp'); else app.setState((s) => ({ boxes: s.boxes.filter((one) => one.id !== 'whatsapp'), lines: s.lines.filter((one) => !one.includes('whatsapp')) })); } }, 'code'); } else app.reply('This is your whole app. Drag the boxes, join them, or add a new one.'); app.show('map'); } },
    { id: 'log', icon: 'log', name: 'Logs', hint: 'Colours, search, only problems', ask: 'Show me the server logs.', test: /\blogs?\b|console/i, go: (app, text) => {
      const log = AP.live.log; const named = ['Server', 'Page', 'Lead', 'Dev 1', 'Dev 2', 'Dev 3', 'Checker', 'Tests'].find((one) => text.toLowerCase().includes(one.toLowerCase())); const find = /(?:search|find|look for)\s+(?:the\s+)?(?:logs?\s+)?(?:for\s+)?["“']?(.+?)["”']?(?:\s+in (?:the )?logs?)?[.?]?$/i.exec(text); const words = find && !/^(the )?logs?$/i.test(find[1]) ? find[1] : ''; const bad = /error|problem|wrong|failed/i.test(text) && !words;
      log.set({ source: words || bad ? 'All' : named || 'All', find: words, task: '', off: bad ? ['ok', 'cmd', 'ai', 'read', 'info'] : [] });
      const n = log.state.lines.filter((one) => one.kind === 'error').length;
      app.reply(words ? 'Here are the lines with **' + words + '**. Press Enter to go from one to the next.' : bad ? n + (n === 1 ? ' error' : ' errors') + ' and the warnings. Press a line to see all of it, or ask me to fix it.' : 'This is the live log' + (named ? ' of ' + named : '') + '. Red is an error, yellow a warning, green is good. Press a line to see all of it.');
      app.show('logs');
    } },
    { id: 'cost', icon: 'bars', name: 'Speed and cost', hint: 'Tokens per second, ₹ a day', ask: 'How fast is the team, and what did it cost today?', test: /\bcosts?\b|\bspe(nd|nt)\b|\bspeed\b|\bfast\b|tokens?/i, go: (app) => {
      app.reply(`${board.state.held ? 0 : board.state.series[board.state.series.length - 1]} tokens per second now. Today cost ${rupees(D.days[29])} of your ${rupees(app.state.limits.day)} limit.`); app.show('cost');
    } },
    { id: 'knows', icon: 'file', name: 'What the AI knows', hint: 'Files, notes, token limit', ask: 'Always remember: we close at 9 at night.', test: /remember|\bknows?\b|\bnotes?\b|context/i, go: (app, text) => { const note = /remember(?: that|:)?\s+(.+)/i.exec(text); if (note) { const words = note[1].replace(/[.]$/, ''); if (!app.state.notes.some((one) => one.text.toLowerCase() === words.toLowerCase())) app.setState((s) => ({ notes: [...s.notes, { id: app.id(), text: words[0].toUpperCase() + words.slice(1), from: 'you' }] })); app.reply('I will. It is now a note for this project, and every AI reads it.'); } else app.reply('These are the notes and files that every AI reads.'); app.show('knows'); } },
    { id: 'roles', icon: 'user', name: 'Roles and rights', hint: 'Who may do what', ask: 'Let Dev 3 look things up on the web.', test: /\broles?\b|\brights?\b|on the web|\bpermission/i, go: (app, text) => { app.show('roles'); if (/web/i.test(text)) app.reply('That is a strong right, so you decide. A bad page could trick it, but it cannot send your files out.', { kind: 'buttons', list: [['Allow', true], ['No', false]], then: (word) => { if (word === 'Allow') { app.setState((s) => ({ roles: s.roles.map((one) => (one.id === 'dev3' ? { ...one, web: true } : one)) })); app.toast('Dev 3 may use the web'); } } }); else app.reply('Here you say what each AI may do.'); } },
    { id: 'safety', icon: 'lock', name: 'Safety and limits', hint: 'Rights, spending, blocked acts', ask: 'Never spend more than ₹400 a day.', test: /\bsafe(ty)?\b|\blimits?\b|blocked/i, go: opened('safety', 'These are your limits, and what the AIs must always ask first.') },
    { id: 'alerts', icon: 'bell', name: 'Alerts', hint: 'What reaches your phone', ask: 'Tell me on my phone when something needs me.', test: /alerts?|notif|on my phone when/i, go: opened('alerts', 'Done. You get an alert for a question, a finished task and a spending limit.') },
    { id: 'account', icon: 'route', name: 'Account and AIs', hint: 'Connect AIs, choose who does what', ask: 'Which AI does what?', test: /which ai|account|settings?|connect|\broute|routing|provider/i, go: opened('account', 'Connect your AIs here, and choose which one does which work.') },
    { id: 'plans', icon: 'spark', name: 'Free and Pro', hint: 'What you get, what it costs', ask: 'Go on working after I shut my laptop.', test: /\bpro\b|shut my laptop|upgrade|\bplans?\b|price of/i, go: (app) => app.need('For that the work must run on our servers.', () => app.reply('For that the work must run on our servers, which is part of Pro. On the free account it waits, and goes on when you open the laptop.', { kind: 'plans' })) }
  ];
  const special = [
    [/\bmap of (the|my) app\b|show (me )?(the|my) map/i, (app, text) => AP.actions.find((one) => one.id === 'map').go(app, text)],
    [/^fix this error: /i, (app, text) => { const pay = /pay/i.test(text); app.reply(pay ? 'The order was empty when the payment started. I check it first now.' : 'I found the reason. The code counted items, not price and count.', { kind: 'diff', name: pay ? 'server/pay.ts' : 'src/order.tsx', before: pay ? '  const amount = totalOf(order.items);' : '  const total = cart.length * 60;', after: pay ? '  const amount = totalOf(order?.items ?? []);' : '  const total = cart.reduce((sum, item) => sum + item.price * item.count, 0);' }, 'code'); const name = pay ? 'server/pay.ts' : 'src/order.tsx'; const [from, to] = pay ? ['totalOf(order.items)', 'totalOf(order?.items ?? [])'] : ['cart.length * 60', 'cart.reduce((sum, item) => sum + item.price * item.count, 0)']; app.write(name, app.state.files[name].replace(from, to)); AP.live.log.add('Tests', '43 tests passed in 3.0 s'); }],
    [/\blogs?\b/i, (app, text) => AP.actions.find((one) => one.id === 'log').go(app, text)],
    [/(never|more than|limit).*\d/i, (app, text) => { const value = Number(/(\d[\d,]*)/.exec(text)[1].replace(/,/g, '')); app.limit('day', value); app.reply(`Done. At ${rupees(value)} the whole team stops and tells you. It goes on the next day, or when you raise the limit.`); app.show('safety'); }],
    [/total.*wrong|wrong.*total|fix.*total/i, fixTotal],
    [/\b(break|broke|broken|crash|not open|stopped working|error)\b/i, (app) => { shop.break(); app.reply('The page stopped working. One word is spelled wrong in **menu.tsx**. This puts it right:', { kind: 'diff', name: 'menu.tsx, line 12', before: '{items.mpa(showItem)}', after: '{items.map(showItem)}', fix: () => shop.repair() }, 'code'); app.show('run'); }],
    [/^(hi|hello|hey|namaste)\b/i, (app) => app.reply('Hello' + (app.state.user ? ', ' + app.state.user.name : '') + '. Tell me what you want to make, or press + to see everything.')],
    [/^(help|what can you)/i, (app) => { app.reply('Press any line below, or just write what you want.', { kind: 'try' }); }]
  ];
  AP.think = (app, text) => {
    const part = !/^(where|find|search)/i.test(text) && shop.hear(text);
    if (part) { app.reply(part + ' is changed on the page. Keep it or undo it there.', null, 'code'); app.show('run'); return; }
    const own = special.find(([test]) => test.test(text));
    if (own) { own[1](app, text); return; }
    const exact = AP.actions.find((one) => one.ask === text) || AP.first.find((one) => one.test.test(text)) || AP.actions.find((one) => one.test.test(text));
    if (exact && exact.ask === text && exact.id === 'files') { fixTotal(app); return; }
    if (exact) { exact.go(app, text); return; }
    if (app.state.panel === 'board') { board.split(text); app.reply('I made it into tasks. See the lane Ready.'); return; }
    app.reply('This is an example, so I know only some requests. Try one of these:', { kind: 'try' });
  };
  AP.makeCode = (app, id) => {
    const box = app.state.boxes.find((one) => one.id === id); const word = box.name.replace(/[^A-Za-z0-9 ]/g, '').trim(); const file = 'server/' + (word.toLowerCase().replace(/ +/g, '-') || 'part') + '.ts'; const call = word.replace(/ +(\w)/g, (_, one) => one.toUpperCase()).replace(/^\w/, (one) => one.toUpperCase()) || 'Part';
    app.write(file, `import { totalOf } from './orders';\n\nexport function send${call}(order) {\n  const amount = totalOf(order.items);\n  return { to: order.name, text: 'Your bill is ₹' + amount };\n}`);
    app.reply(`I made **${file}**. It is a new file, so it waits in Git until you save it.`, { kind: 'go', to: 'files', label: 'See the code', more: { file } }, 'code');
    app.toast(file + ' is made');
  };
}
