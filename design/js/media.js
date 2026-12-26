{
  const { html, app, Icon, use, B, T } = AP; const { useEffect, useRef } = React; const { rupees } = AP.tools;
  const MOST = 100 * 1024 * 1024; const NOTE = 'The AI cannot watch a video. It only shows in the chat.';
  const kindOf = (type) => (/^image\/(png|jpeg|gif|webp|avif)$/.test(type) ? 'picture' : type.startsWith('video/') ? 'video' : '');

  app.setState({ adds: [], big: null });
  app.take = (files) => {
    const adds = [];
    for (const one of files) {
      const kind = kindOf(one.type);
      if (!kind) app.toast(one.name + ' is not a picture or a video', 'alert');
      else if (one.size > MOST) app.toast(one.name + ' is larger than 100 MB', 'alert');
      else adds.push({ id: app.id(), kind, name: one.name, src: URL.createObjectURL(one) });
    }
    app.setState((s) => ({ adds: [...s.adds, ...adds] }));
  };
  app.leave = (id) => { const one = app.state.adds.find((it) => it.id === id); if (one) URL.revokeObjectURL(one.src); app.setState((s) => ({ adds: s.adds.filter((it) => it.id !== id) })); };
  app.enlarge = (list, at) => app.setState({ big: { list, at } });

  const Still = ({ one }) => (one.kind === 'video' ? html`<video src=${one.src + '#t=0.1'} preload="metadata" muted playsInline tabIndex="-1" aria-hidden="true"></video><span class="playsign"><${Icon} name="play" size=${16} /></span>` : html`<img src=${one.src} alt="" />`);
  AP.Adds = () => {
    const { adds } = app.state; if (!adds.length) return null;
    return html`<div class="adds"><ul aria-label="Added files">${adds.map((one, i) => html`<li key=${one.id}><button type="button" class="tile" aria-label=${'Open ' + one.name} title=${one.name} onClick=${() => app.enlarge(adds, i)}><${Still} one=${one} /></button><${B} icon="x" label=${'Remove ' + one.name} size=${15} go=${() => app.leave(one.id)} /></li>`)}</ul>${adds.some((one) => one.kind === 'video') && html`<p class="q">${NOTE}</p>`}</div>`;
  };
  AP.Shown = ({ list }) => html`<div class="shown">${list.map((one, i) => (one.kind === 'video'
    ? html`<video key=${one.id} class="clip9" src=${one.src} controls playsInline preload="metadata" aria-label=${one.name}></video>`
    : html`<button type="button" key=${one.id} class="open9" aria-label=${'Open ' + one.name} onClick=${() => app.enlarge(list, i)}><img src=${one.src} alt=${one.name} /></button>`))}</div>`;

  AP.Big = () => {
    const { big } = use(app); const box = useRef(null); const open = !!big;
    useEffect(() => { const node = box.current; if (open && node && !node.open) { node.showModal(); node.focus(); } }, [open]);
    if (!big) return null;
    const { list, at } = big; const one = list[at]; const close = () => app.setState({ big: null }); const go = (step) => { const next = at + step; if (list[next]) app.enlarge(list, next); };
    const key = (event) => { if (event.target.tagName === 'VIDEO') return; if (event.key === 'ArrowRight') go(1); if (event.key === 'ArrowLeft') go(-1); };
    return html`<dialog class="big9" ref=${box} tabIndex="-1" aria-label=${one.name} onClose=${close} onKeyDown=${key} onClick=${(event) => { if (event.target === box.current || event.target.className === 'mid9') close(); }}>
      <header><b>${one.name}</b>${list.length > 1 && html`<span>${at + 1} of ${list.length}</span><${B} icon="chev" cls="last9" label="The one before" disabled=${at === 0} go=${() => go(-1)} /><${B} icon="chev" cls="next9" label="The next one" disabled=${at === list.length - 1} go=${() => go(1)} />`}<${B} icon="x" label="Close" go=${close} /></header>
      <div class="mid9">${one.kind === 'video' ? html`<video key=${one.id} src=${one.src} controls playsInline aria-label=${one.name}></video>` : html`<img src=${one.src} alt=${one.name} />`}</div></dialog>`;
  };

  const priceOf = (name) => { const { columns, rows } = app.state.tables.items; const row = rows.find((one) => one[columns.indexOf('name')] === name); return row ? rupees(row[columns.indexOf('price')]) : ''; };
  AP.cards.made = ({ card }) => html`<div class="made">${card.list.map((one) => { const price = one.page && priceOf(one.page); return html`<section key=${one.title} class=${one.tone || ''} aria-label=${one.title}>${one.tag && html`<small class="tag9">${one.tag}</small>`}<h3>${one.title}</h3>${price && html`<b class="price9">${price}</b>`}${one.text && html`<p>${one.text}</p>`}${one.facts && html`<dl>${one.facts.map(([label, value]) => html`<div key=${label}><dt>${label}</dt><dd>${value}</dd></div>`)}</dl>`}${one.steps && html`<ol>${one.steps.map((step) => html`<li key=${step}>${step}</li>`)}</ol>`}${price && html`<small>The price comes from your menu, not from the AI.</small>`}${one.ask && html`<div class="btns">${one.ask.map((question) => html`<${T} key=${question} icon="ask" go=${() => app.send(question)}>${question}<//>`)}</div>`}</section>`; })}</div>`;

  const answers = [
    [/water runs|slow/i, 'Stop using it first. Slow water means chalk inside.', [{ tone: 'danger', tag: 'Take care', title: 'The water runs slowly', text: 'The machine is hot. Wait 20 minutes before you open it.', steps: ['Switch it off and pull the plug.', 'Take out the filter and look for chalk.', 'Fill the tank with descaler and water.', 'Run it two times, then two times with clean water.'], ask: ['How do I clean the coffee machine?'] }]],
    [/hot day|summer|cold drink/i, 'Two cold ideas from your menu:', [{ page: 'Cold brew', tag: 'Best for a hot day', title: 'Cold brew', text: 'Made the evening before, so it is quick to serve.', facts: [['Served', 'With ice'], ['Ready in', '1 minute']] }, { page: 'Ginger tea', tag: 'For a small price', title: 'Ginger tea', text: 'Serve it over ice with a slice of lemon.', facts: [['Served', 'Over ice'], ['Ready in', '4 minutes']] }]],
    [/clean/i, 'Do it every evening, after the last cup.', [{ tone: 'good', tag: 'Every evening', title: 'Clean the coffee machine', facts: [['Time', '10 minutes'], ['You need', 'A brush and warm water']], steps: ['Switch it off and let it cool.', 'Take out the filter and wash it.', 'Brush the head where the water comes out.', 'Run one cup of clean water.'], ask: ['What if the water runs slowly?', 'Which drink is best on a hot day?'] }]]
  ];
  AP.actions.push({ id: 'cards', icon: 'square', name: 'Cards', hint: 'Steps, facts and prices', ask: 'How do I clean the coffee machine?', test: /\bcards?\b|coffee machine|water runs|hot day|cold drink/i, go: (me, text) => { const [, say, list] = answers.find(([test]) => test.test(text)) || answers[2]; me.reply(say, { kind: 'made', list }); } });
}
