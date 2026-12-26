{
  const { html, app, live, Icon, use, view } = AP; const { useState, useEffect, useRef } = React; const { rupees } = AP.tools; const D = AP.data;
  const B = (AP.B = ({ icon, label, go, cls = '', on, size, ...more }) => html`<button type="button" class=${'ib ' + cls + (on ? ' on' : '')} aria-label=${label} title=${label} aria-pressed=${on === undefined ? undefined : !!on} onClick=${go} ...${more}><${Icon} name=${icon} size=${size || 19} /></button>`);
  const T = (AP.T = ({ icon, go, cls = '', children, ...more }) => html`<button type="button" class=${'tb ' + cls} onClick=${go} ...${more}>${icon && html`<${Icon} name=${icon} size=${17} />`}${children}</button>`);
  const Face = (AP.Face = ({ letter, colour, busy }) => html`<span class=${'face' + (busy ? ' busy' : '')} style=${'background: ' + colour}>${letter}</span>`);
  const bold = (text) => text.split('**').map((part, i) => (i % 2 ? html`<strong key=${i}>${part}</strong>` : part));

  const Start = ({ card, id }) => {
    const [step, setStep] = useState(card.done ? 3 : 0);
    useEffect(() => {
      if (step >= 3) return undefined;
      const wait = setTimeout(() => { setStep(step + 1); if (step === 2) { app.settle(id, 'Running'); if (card.then) card.then(); live.shop.setState({ log: true }); live.shop.start(); app.show('run'); } }, 650);
      return () => clearTimeout(wait);
    }, [step]);
    return html`<ul class="steps3">${[['Found the project', 'React, 8 files'], ['Installed what it needs', '214 packages'], ['Started the page', 'localhost:3000']].map(([name, hint], i) => html`<li key=${name} class=${i < step ? 'done' : i === step ? 'now' : ''}><${Icon} name=${i < step ? 'check' : 'clock'} /><span><b>${name}</b><small>${hint}</small></span></li>`)}</ul>`;
  };
  const Team = () => {
    const s = use(live.board); const board = live.board; const agents = board.agents;
    const list = s.tasks.filter((one) => ['working', 'stuck', 'review', 'done'].includes(one.lane) || one.number > 19).slice(0, 5);
    const words = { working: ['Working', '#1d55d3', 'clock'], stuck: ['Asks you', '#8a5a0b', 'ask'], review: ['Check it', '#a01563', 'eye'], done: ['Done', '#0b6b43', 'check'], ready: ['Ready', '#566070', 'clock'], todo: ['Waiting', '#566070', 'clock'] };
    const ask = s.tasks.find((one) => one.lane === 'stuck' && one.question);
    return html`<section class="box2" aria-label="Parts of the job"><header><b>${list.filter((one) => one.lane === 'done').length} of ${list.length} parts done</b><${B} icon=${s.held ? 'play' : 'pause'} label=${s.held ? 'Go on' : 'Pause all'} go=${() => board.setState({ held: !s.held })} /><${T} icon="lanes" go=${() => app.show('board')}>Board<//></header>
      <ul>${list.map((one) => { const [word, ink, icon] = words[one.lane]; const agent = agents[one.who]; return html`<li key=${one.id}><button type="button" onClick=${() => { board.setState({ side: one.id }); app.show('board'); }}><span style=${'color: ' + ink}><${Icon} name=${icon} /></span><span class="grow"><b>${one.title}</b><small>${agent ? agent[0] : 'No AI yet'}${one.lane === 'working' && !one.paused && !s.held ? ', ' + one.say : ''}</small>${one.lane === 'working' && html`<i class="line"><i style=${'width: ' + Math.round((one.step * 100 + one.part) / 4) + '%'}></i></i>`}</span><em style=${'color: ' + ink}>${word}</em></button></li>`; })}</ul>
      ${ask && html`<div class="asks"><span><b>${ask.title} asks:</b> ${ask.question}</span><span class="btns"><${T} go=${() => board.answer(ask.id, 'Yes')}>Yes<//><${T} go=${() => board.answer(ask.id, ask.id === 'T-15' ? 'Only UPI' : 'No')}>${ask.id === 'T-15' ? 'Only UPI' : 'No'}<//></span></div>`}</section>`;
  };
  const Plans = () => {
    const s = app.state; const list = [['Free', '₹0', ['Team of 3 AIs', 'GitHub', 'Chats on every device']], ['Pro', '₹ to be decided', ['Work goes on in the cloud', 'Team of up to 10 AIs', 'AI credits, no key needed', 'Share with your team']]];
    return html`<div class="plans">${list.map(([name, price, has]) => html`<section key=${name} class=${s.plan === name ? 'on' : ''}><header><b>${name}</b><span>${price}</span></header><ul>${has.map((one) => html`<li key=${one}><${Icon} name="check" size=${16} />${one}</li>`)}</ul>${s.plan === name ? html`<small>Your plan now</small>` : html`<${T} cls=${name === 'Pro' ? 'dark' : ''} go=${() => { app.setState({ plan: name }); app.toast(name === 'Pro' ? 'Pro is on. Example: no money was taken' : 'You are on Free'); }}>${name === 'Pro' ? 'Try Pro' : 'Go back to Free'}<//>`}</section>`)}</div>`;
  };
  const Templates = ({ card, id }) => html`<div class="temps">${D.templates.map((one) => html`<button type="button" key=${one.id} disabled=${!!card.done} class=${card.done === one.name ? 'on' : ''} onClick=${() => { app.settle(id, one.name); app.push({ me: true, text: one.name }); app.reply('Good. I am making **' + one.page.brand + '** now.', { kind: 'start', then: () => live.shop.use(one.page) }, 'code'); }}><svg viewBox="0 0 120 70" aria-hidden="true"><rect width="120" height="70" fill=${one.colours[0]} /><rect x="10" y="10" width="46" height="6" rx="3" fill=${one.colours[1]} /><rect x="10" y="21" width="32" height="4" rx="2" fill=${one.colours[2]} />${[0, 1, 2].map((i) => html`<rect key=${i} x=${10 + i * 35} y="34" width="30" height="26" rx="4" fill=${i === 1 ? one.colours[1] : one.colours[2]} />`)}</svg><b>${one.name}</b><small>${one.hint}</small></button>`)}</div>`;
  const Try = () => html`<div class="tries">${AP.actions.map((one) => html`<button type="button" key=${one.id} onClick=${() => app.send(one.ask)}><${Icon} name=${one.icon} size=${17} />${one.ask}</button>`)}</div>`;
  const cards = {
    start: Start, team: Team, plans: Plans, templates: Templates, try: Try,
    signin: ({ card }) => (app.state.user ? html`<p class="ok"><${Icon} name="check" />Signed in as Asha</p>` : html`<div class="box2 pad"><p>You also get a team of 3 AIs, GitHub, and your chats on every device. It costs nothing.</p><div class="btns"><${T} cls="dark" go=${() => app.setState({ signing: true })}>Sign in<//></div></div>`),
    buttons: ({ card, id }) => (card.done ? html`<p class="ok"><${Icon} name="check" />${card.done}</p>` : html`<div class="btns">${card.list.map(([word, main]) => html`<${T} key=${word} cls=${main ? 'dark' : ''} go=${() => { app.settle(id, word); card.then(word); }}>${word}<//>`)}</div>`),
    go: ({ card }) => html`<div class="btns"><${T} go=${() => app.show(card.to, card.more)}>${card.label}<//></div>`,
    saved: ({ card }) => html`<div class="box2 pad flat"><span style="color: #0b6b43"><${Icon} name="check" /></span><span class="grow"><b>${card.text}</b><small>${card.hint}</small></span><${B} icon="git" label="Open Git" go=${() => app.show('git')} /></div>`,
    diff: ({ card, id }) => html`<div class="box2"><header><b class="mono">${card.name}</b></header><pre class="cut">- ${card.before.trim()}</pre><pre class="add">+ ${card.after.trim()}</pre><footer>${card.done ? html`<p class="ok"><${Icon} name="check" />${card.done}</p>` : card.fix ? html`<${T} cls="dark" go=${() => { card.fix(); app.settle(id, 'Fixed'); }}>Fix it<//>` : html`<${T} go=${() => { app.write(card.name, app.state.files[card.name].replace(card.after, card.before)); app.settle(id, 'Taken back'); }} icon="undo">Take back<//>`}<${T} go=${() => app.see(card.name.split(',')[0].includes('/') ? card.name : 'src/' + card.name.split(',')[0], card.fix ? 10 : 6)}>See the code<//></footer></div>`,
    marks: ({ card }) => html`<div class="box2 marks"><${AP.Marks} strokes=${card.strokes} small /></div>`,
    picture: ({ card }) => html`<img class="sent" src=${card.src} alt="The picture you added" />`
  };
  AP.cards = cards;
  const Msg = ({ msg }) => {
    const Card = msg.card && cards[msg.card.kind];
    return html`<div class=${'msg' + (msg.me ? ' me' : '')}>${msg.text && html`<p>${msg.me ? msg.text : bold(msg.text)}</p>`}${Card && html`<${Card} card=${msg.card} id=${msg.id} />`}${!msg.me && msg.by && html`<small class="by">${msg.by}</small>`}</div>`;
  };

  const Menu = () => {
    const s = app.state; const words = s.typed.replace(/^\//, '').trim().toLowerCase();
    const at = /@([^@\s]*)$/.exec(s.typed); const file = at && !s.typed.startsWith('/');
    const list = file ? Object.keys(s.files).filter((one) => one.toLowerCase().includes(at[1].toLowerCase())).map((one) => ({ id: one, icon: 'code', name: one, hint: s.files[one].split('\n').length + ' lines', file: true })) : AP.actions.filter((one) => (one.name + ' ' + one.hint).toLowerCase().includes(words));
    const go = (one) => { if (one.file) { app.setState({ typed: s.typed.replace(/@[^@\s]*$/, one.id + ' '), menu: false }); const say = document.getElementById('message'); if (say) say.focus(); return; } app.setState({ typed: '' }); app.send(one.ask); };
    AP.pickMenu = () => { if (list[s.pick] || list[0]) go(list[s.pick] || list[0]); };
    return html`<div class="menu" role="menu" aria-label="Everything you can open">${list.length === 0 && html`<p class="q pad">Nothing with that name.</p>`}${list.map((one, i) => html`<button type="button" role="menuitem" key=${one.id} class=${i === s.pick ? 'on' : ''} onClick=${() => go(one)}><${Icon} name=${one.icon} /><span><b>${one.name}</b><small>${one.hint}</small></span></button>`)}</div>`;
  };
  const Composer = (AP.Composer = ({ hint }) => {
    const s = app.state; const file = useRef(null);
    const type = (event) => { const typed = event.target.value; app.setState({ typed, menu: typed.startsWith('/') || /(^|\s)@[^@\s]*$/.test(typed), pick: 0 }); };
    const key = (event) => {
      if (s.menu && event.key === 'ArrowDown') { event.preventDefault(); app.setState({ pick: s.pick + 1 }); }
      if (s.menu && event.key === 'ArrowUp') { event.preventDefault(); app.setState({ pick: Math.max(0, s.pick - 1) }); }
      if (event.key === 'Escape') app.setState({ menu: false });
      if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); if (s.menu) AP.pickMenu(); else app.send(); }
    };
    const picture = (event) => { const one = event.target.files[0]; event.target.value = ''; if (!one) return; const read = new FileReader(); read.onload = () => { app.push({ me: true, text: '', card: { kind: 'picture', src: read.result } }); setTimeout(() => app.reply('I have your picture. In this example I cannot really look at it, but in the real app I can use it.', null, 'picture'), 600); }; read.readAsDataURL(one); };
    return html`<div class="say3">${s.menu && html`<${Menu} />`}<div class="box3"><input id="message" type="text" aria-label="Message" autocomplete="off" placeholder=${hint || (s.lang !== 'English' ? 'कुछ भी पूछिए' : s.msgs.length ? 'Ask for a change' : 'Ask Jugaaadi Assistant')} value=${s.typed} onChange=${type} onKeyDown=${key} /><div><${B} icon="plus" label="Open everything" on=${s.menu} go=${() => app.setState({ menu: !s.menu, pick: 0 })} /><${B} icon="clip" label="Add a picture" go=${() => file.current.click()} /><input ref=${file} type="file" accept="image/*" hidden onChange=${picture} aria-label="Picture" /><span class="grow"></span><select class="ai" aria-label="Which AI answers" value=${s.pickAi} onChange=${(event) => app.setState({ pickAi: event.target.value })}><option value="">Auto</option>${s.ais.filter((one) => one.on).map((one) => html`<option key=${one.id} value=${one.name}>${one.name}</option>`)}</select><${B} icon="up" label="Send" cls="dark" go=${() => app.send()} /></div></div></div>`;
  });
  const hello = () => { const hour = new Date().getHours(); if (app.state.lang !== 'English') return hour < 12 && hour > 4 ? 'सुप्रभात' : 'नमस्ते'; return hour < 5 || hour >= 22 ? 'Working late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'; };
  AP.Chat = () => {
    const s = app.state; const end = useRef(null);
    useEffect(() => { const node = end.current; if (node) node.scrollTop = node.scrollHeight; }, [s.msgs.length, s.busy, s.panel]);
    if (!s.msgs.length && !s.busy) {
      const word = hello();
      return html`<main class="chat empty"><div class="hello"><span class="logo"><${Icon} name="chat" size=${20} /></span><h1>${s.user ? word + ', ' + s.user.name + (word === 'Working late' ? '?' : '') : word + (word === 'Working late' ? '?' : '')}</h1></div><${Composer} /></main>`;
    }
    return html`<main class="chat"><div class="thread" ref=${end}>${s.msgs.map((msg) => html`<${Msg} key=${msg.id} msg=${msg} />`)}${s.busy && html`<div class="msg"><p class="think" role="status" aria-label="Thinking"><i></i><i></i><i></i></p></div>`}</div><${Composer} /></main>`;
  };
  AP.Chats = () => {
    const s = app.state; const list = s.chats.filter((one) => (one.name + one.msgs.map((msg) => msg.text).join(' ')).toLowerCase().includes(s.seek.toLowerCase()));
    return html`<aside class="chats" aria-label="Chats"><label class="seek"><${Icon} name="search" size=${17} /><input id="seek" type="text" aria-label="Search chats" placeholder="Search chats" value=${s.seek} onChange=${(event) => app.setState({ seek: event.target.value })} /></label>${['Today', 'Yesterday', 'Earlier'].map((day) => { const some = list.filter((one) => one.day === day); return some.length > 0 && html`<section key=${day}><h2>${day}</h2>${some.map((one) => html`<div key=${one.id} class=${'chat1' + (one.id === s.chat ? ' on' : '')}><button type="button" onClick=${() => app.load(one.id)}>${one.name}</button><${B} icon="bin" label=${'Delete ' + one.name} size=${16} go=${() => app.drop(one.id)} /></div>`)}</section>`; })}${list.length === 0 && html`<p class="q pad">No chat with that word.</p>`}</aside>`;
  };
}
