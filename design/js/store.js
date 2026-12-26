{
  const { same, changed, clock, search, sql, rupees } = AP.tools; const D = AP.data;
  const sizeNow = () => (window.innerWidth < 700 ? 'phone' : window.innerWidth < 1100 ? 'tablet' : 'pc');
  const WIDE = ['board', 'flow'];

  class Store extends AP.Logic {
    constructor() {
      super();
      const base = same(D.files);
      this.count = 0;
      this.state = {
        size: sizeNow(), user: null, plan: 'Free', signing: false, next: null, msgs: [], chat: null, name: 'New chat', chats: same(D.chats), typed: '', busy: false,
        panel: null, chatOn: null, menu: false, pick: 0, list: false, seek: '', toasts: [],
        base, files: same(base), file: 'src/home.tsx', line: null, tabs: ['src/home.tsx'], pickAi: '', branch: 'main', branches: ['main', 'order-page'], github: null, note: '', sent: 0,
        history: [{ id: 3, text: 'Address form', who: 'Dev 1', at: '10:13' }, { id: 2, text: 'Menu page', who: 'You', at: '9:40' }, { id: 1, text: 'First version', who: 'Lead', at: 'yesterday' }].map((one) => ({ ...one, files: base })),
        tables: same(D.tables), table: 'orders', ask: "select name, amount from orders where paid = 'no'", result: null,
        roles: same(D.roles), ais: same(D.ais), rules: D.rules.map((one) => [...one]), notes: same(D.notes), open: D.open.map((one) => [...one]),
        limits: { task: 170, day: 500, tries: 3, time: 30, team: 3 }, asks: { remove: true, web: true, join: true, box: false }, alerts: { ask: true, ready: true, fail: true, spend: true, joined: false, quiet: true }, motion: 'Full',
        keepLogs: '30 days', projects: [{ id: 'shop', name: 'coffee-shop', hint: 'React, 8 files, from this computer' }, { id: 'old', name: 'old-blog', hint: 'From GitHub, 41 files' }], project: 'shop', commands: { install: 'pnpm install', run: 'pnpm dev', build: 'pnpm build', test: '' }, remote: false, mcp: [true, false], night: 'Light', letters: 'Normal', lang: 'English', zone: 'Asia/Kolkata', installed: false, settingsTab: 'look', level: 'Normal', addresses: ['registry.npmjs.org', 'fonts.googleapis.com'],
        tools: [['mail', 'Mail', 'Read and write drafts', false, 'ask'], ['calendar', 'Calendar', 'See and add dates', false, 'ask'], ['sheet', 'Sheets', 'Read tables', true, 'read'], ['whatsapp', 'WhatsApp', 'Send a message', false, 'ask'], ['web', 'Web pages', 'Read an address you give', true, 'read'], ['drive', 'Files in the cloud', 'Google Drive, OneDrive', false, 'read']].map(([id, name, hint, on, may]) => ({ id, name, hint, on, may })), boxes: same(D.boxes), lines: D.lines.map((one) => [...one]), days: 30, strokes: [], words: 'Where do we work out the total?', meaning: true
      };
      window.addEventListener('resize', () => { const size = sizeNow(); if (size !== this.state.size) this.setState({ size, chatOn: null }); });
    }

    id() { this.count += 1; return this.count; }
    toast(text, icon = 'check') { const id = this.id(); this.setState((s) => ({ toasts: [...s.toasts, { id, text, icon }].slice(-3) })); setTimeout(() => this.setState((s) => ({ toasts: s.toasts.filter((one) => one.id !== id) })), 3600); }
    push(...msgs) { this.setState((s) => ({ msgs: [...s.msgs, ...msgs.map((one) => ({ id: this.id(), ...one }))] })); }
    aiFor(kind) { const s = this.state; if (s.pickAi && s.ais.some((one) => one.on && one.name === s.pickAi)) return s.pickAi; const want = (s.rules.find(([id]) => id === kind) || [])[2]; return (s.ais.find((one) => one.name === want && one.on) || s.ais.find((one) => one.on) || { name: 'No AI connected' }).name; }
    waits() { return this.state.msgs.slice(-2).some((one) => one.card && one.card.kind === 'buttons' && !one.card.done); }
    reply(text, card, kind = 'talk') {
      this.push({ text, card, by: this.aiFor(kind) });
      if (card && card.kind === 'buttons') this.setState((s) => (s.size === 'phone' ? { panel: null } : { chatOn: s.size === 'tablet' && s.panel ? true : s.chatOn }));
    }
    settle(id, done) { this.setState((s) => ({ msgs: s.msgs.map((one) => (one.id === id ? { ...one, card: { ...one.card, done } } : one)) })); }
    chatShown() { const s = this.state; if (!s.panel) return true; if (s.size === 'phone') return false; return s.chatOn === null ? s.size === 'pc' && !WIDE.includes(s.panel) : s.chatOn; }

    show(panel, more, always) {
      const waits = this.waits(); const { size } = this.state;
      if (waits && size === 'phone' && !always) return;
      this.setState({ panel, menu: false, list: false, chatOn: waits && size === 'tablet' ? true : null, ...more });
    }
    close() { this.setState({ panel: null, chatOn: null }); }
    jump(page) { const to = { Main: null, Swarm: null, PhoneSwarm: null, PhoneEmpty: null, PhoneBoard: 'board', Board: 'board', Files: 'files', Run: 'run', PhoneRun: 'run', Steps: 'flow', PhoneFlow: 'flow' }[page]; if (to) this.show(to); else this.close(); }
    fresh() {
      this.keep();
      this.setState({ msgs: [], name: 'New chat', chat: null, panel: null, list: false, menu: false, typed: '', busy: false });
    }
    keep() { const s = this.state; if (!s.msgs.length) return; const id = s.chat || 'n' + this.id(); this.setState({ chat: id, chats: [{ id, name: s.name, day: 'Today', msgs: s.msgs }, ...s.chats.filter((one) => one.id !== id)] }); }
    load(id) { this.keep(); const one = this.state.chats.find((chat) => chat.id === id); this.setState({ msgs: one.msgs.map((msg) => ({ id: this.id(), ...msg })), name: one.name, chat: id, list: false, panel: null, menu: false }); }
    drop(id) { this.setState((s) => ({ chats: s.chats.filter((one) => one.id !== id), ...(s.chat === id ? { msgs: [], chat: null, name: 'New chat' } : {}) })); }

    need(why, next) {
      if (this.state.user) { next(); return; }
      this.reply(why + ' It needs a free account.', { kind: 'signin' });
      this.setState({ next });
    }
    signIn(how, quiet) {
      const next = this.state.next;
      this.setState({ user: { name: 'Asha', full: 'Asha Rao', mail: 'asha@example.com', how }, signing: false, next: null });
      if (!quiet) this.toast('Signed in as Asha');
      if (next) setTimeout(next, 500);
    }
    signOut() { this.setState({ user: null, plan: 'Free', github: null, panel: null }); this.toast('Signed out'); }

    write(name, body) { this.setState((s) => ({ files: { ...s.files, [name]: body } })); }
    see(name, line = null) { this.show('files', { file: name, line }); }
    changes() { return changed(this.state.base, this.state.files); }
    save(note) {
      const list = this.changes(); if (!list.length) return false; const s = this.state;
      const text = note || s.note.trim() || this.noteFor(list);
      this.setState({ base: { ...s.files }, note: '', sent: s.github ? 0 : s.sent + 1, history: [{ id: this.id() + 100, text, who: 'You', at: clock(), files: { ...s.files } }, ...s.history] });
      this.toast(s.github ? 'Saved and sent to GitHub' : 'Saved on this computer');
      return true;
    }
    noteFor(list) { const names = list.map((one) => one.name.split('/').pop().replace(/\.\w+$/, '')); return 'Change ' + names.slice(0, 3).join(', '); }

    send(given) {
      const text = (given === undefined ? this.state.typed : given).trim();
      const media = given === undefined ? this.state.adds : [];
      if ((!text && !media.length) || this.state.busy) return;
      if (text === '/') { this.setState({ menu: true }); return; }
      const first = this.state.msgs.length === 0;
      const name = text || media[0].name; const quiet = !text && media.every((one) => one.kind === 'video');
      this.push({ me: true, text, ...(media.length ? { media } : {}) });
      this.setState({ typed: '', menu: false, busy: !quiet, ...(media.length ? { adds: [] } : {}), ...(first ? { name: name.length > 34 ? name.slice(0, 33).trim() + '…' : name } : {}) });
      if (quiet) return;
      setTimeout(() => { this.setState({ busy: false }); if (media.some((one) => one.kind === 'picture')) this.reply('I have your picture. In this example I cannot really look at it, but in the real app I can use it.', null, 'picture'); else AP.think(this, text); }, 620);
    }

    question(text) { this.setState({ ask: text, result: sql(text, this.state.tables) }); return this.state.result; }
    lookFor(text) { this.setState({ words: text, meaning: true }); return search(text, this.state.files, true); }
    limit(key, value) {
      this.setState((s) => ({ limits: { ...s.limits, [key]: value } }));
      const spent = D.days[D.days.length - 1];
      if (key === 'day') { const over = value < spent; AP.live.board.setState({ held: over }); if (over) this.toast('The team rests: ' + rupees(spent) + ' is already spent today', 'pause'); }
    }
  }
  AP.app = new Store();

  const { board, flow, shop } = AP.logic;
  AP.live.board = new (board(AP.Logic, { view: 'board', side: null, log: true }))();
  AP.live.flow = new (flow(AP.Logic, { run: false }))();
  const Shop = shop(AP.Logic, { edit: {}, sel: null, inspect: false, log: true, msgs: [] });
  AP.live.shop = new (class extends Shop {
    use(page) {
      const now = structuredClone(this.state.now);
      now.brand.text = page.brand; now.menu.text = page.menu; now.title.text = page.title; now.order.text = page.order; now.order.back = page.back;
      page.items.forEach(([text, price], i) => { now['item' + i].text = text; now['item' + i].price = price; });
      this.setState({ now, kept: structuredClone(now), sel: null, inspect: false, cart: 0, photo: false });
      this.toFiles(now);
    }
    toFiles(now) {
      const app = AP.app; const files = { ...app.state.files };
      const more = (part, first, key) => (part[key] === first[0] ? '' : ` colour="${part[key]}"`) + (part.size === first[1] ? '' : ` size={${part.size}}`);
      if (files['src/home.tsx']) files['src/home.tsx'] = files['src/home.tsx'].replace(/<Heading.*<\/Heading>/, () => `<Heading${more(now.title, ['#3a2618', 32], 'ink')}>${now.title.text}</Heading>`).replace(/<OrderButton.*<\/OrderButton>/, () => `<OrderButton to="/order"${more(now.order, ['#8a3f12', 15], 'back')}${now.order.round === 22 ? '' : ` corner={${now.order.round}}`}>${now.order.text}</OrderButton>`);
      if (files['src/TopRow.tsx']) files['src/TopRow.tsx'] = files['src/TopRow.tsx'].replace(/<ShopName.*<\/ShopName>/, () => `<ShopName${more(now.brand, ['#3a2618', 16], 'ink')}>${now.brand.text}</ShopName>`).replace(/<MenuLink.*<\/MenuLink>/, () => `<MenuLink to="/menu"${more(now.menu, ['#3a2618', 15], 'ink')}>${now.menu.text}</MenuLink>`);
      let i = -1; if (files['src/menu.tsx']) files['src/menu.tsx'] = files['src/menu.tsx'].replace(/\{ name: '[^']*'/g, (was) => { i += 1; return now['item' + i] ? `{ name: '${now['item' + i].text.replace(/'/g, '’')}'` : was; });
      app.setState({ files });
    }
    keep() { const name = this.state.now[this.state.sel].name; super.keep(); this.toFiles(this.state.now); AP.app.push({ text: '', card: { kind: 'saved', text: name + ' changed', hint: 'Saved in the files. See it in Git.' } }); AP.app.toast(name + ' changed'); }
    break() { this.setState({ status: 'broken', sel: null, inspect: false, log: true }); this.note('Error: items.mpa is not a function'); this.note('at menu.tsx, line 12'); }
    repair() { this.start(); AP.app.toast('Fixed: menu.tsx, line 12'); }
    hear(text) {
      const low = text.toLowerCase(); const has = (word) => low.includes(word);
      const to = { order: /button|order now/, title: /heading|title/, brand: /shop name|brand/, menu: /menu link/, item0: /item/ };
      const id = Object.keys(to).find((one) => to[one].test(low)) || this.state.sel; if (!id) return null;
      const part = this.state.now[id]; const values = {}; const colours = { green: '#0b6b43', blue: '#1d55d3', black: '#1b1f24', brown: '#8a3f12', red: '#b42318', violet: '#6d28d9', purple: '#6d28d9' };
      const hue = Object.keys(colours).find(has); const said = /(?:say|says|to|text)\s+["“'](.+?)["”']/i.exec(text);
      if (has('big')) values.size = Math.min(44, part.size + 4); if (has('small')) values.size = Math.max(10, part.size - 4);
      if (hue) values[id === 'order' ? 'back' : 'ink'] = colours[hue];
      if (id === 'order' && has('round')) values.round = 22; if (id === 'order' && has('sharp')) values.round = 4; if (said) values.text = said[1];
      if (!Object.keys(values).length) return null;
      this.setState({ sel: id, inspect: true, status: 'running' }); this.change(values);
      return part.name;
    }
    renderVals() {
      const s = this.state; const vals = super.renderVals();
      if (AP.app.state.size === 'phone') vals.p.title.size = Math.round(s.now.title.size * 0.78) + 'px';
      const broken = s.status === 'broken';
      return { ...vals, photo: !!s.photo, broken, waiting: !vals.running && !broken, repair: () => this.repair(), ...(broken ? { status: 'Error', dot: '#b42318' } : {}) };
    }
  })();
}
