{
  const { html, app, Icon, use, B } = AP;
  const Bar = () => {
    const s = app.state; const me = s.user ? html`<button type="button" class="me3" aria-label="Asha Rao, account" title="Account" onClick=${() => app.show('account')}><span>AR</span></button>` : html`<${B} icon="user" label="Sign in" go=${() => app.setState({ signing: true })} />`;
    return html`<nav class="rail" aria-label="Main"><${B} icon="menu" label=${s.list ? 'Close the list of chats' : 'Open the list of chats'} on=${s.list} go=${() => app.setState({ list: !s.list, menu: false })} /><b class="name">${s.list ? 'Chats' : s.msgs.length ? s.name : ''}</b><${B} icon="plus2" label="New chat" go=${() => app.fresh()} />${s.panel && s.size !== 'phone' && html`<${B} icon="chat" label=${app.chatShown() ? 'Hide the chat' : 'Show the chat'} on=${app.chatShown()} go=${() => app.setState({ chatOn: !app.chatShown() })} />`}<span class="grow"></span>${me}</nav>`;
  };
  const App = () => {
    const s = use(app); const Panel = s.panel && AP.panels[s.panel]; const phone = s.size === 'phone';
    return html`<div class=${`app shell ${s.size}` + (Panel ? ' has' : '') + (s.motion === 'Less' ? ' calm' : '') + (!s.signing && (s.night === 'Dark' || (s.night !== 'Light' && matchMedia('(prefers-color-scheme: dark)').matches)) ? ' night' : '') + (s.letters === 'Normal' ? '' : s.letters === 'Big' ? ' big1' : ' big2')}>${!(phone && Panel) && html`<${Bar} />`}${s.list && html`<${AP.Chats} />`}${!(phone && s.list) && app.chatShown() && html`<${AP.Chat} />`}${Panel && html`<section class="panel" key=${s.panel} aria-label="Work"><${Panel} /></section>`}${s.signing && html`<${AP.SignIn} />`}<${AP.Float} />${s.big && html`<${AP.Big} />`}<div class="toasts" role="status">${s.toasts.map((one) => html`<p key=${one.id}><${Icon} name=${one.icon} />${one.text}</p>`)}</div></div>`;
  };
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || !event.data || typeof event.data.show !== 'string') return;
    const id = event.data.show; const one = AP.actions.find((it) => it.id === id);
    if (id === 'chat') app.fresh(); else if (id === 'chats') app.setState({ list: true, panel: null }); else if (id === 'menu') app.setState({ menu: true, panel: null, list: false }); else if (id === 'signin') app.setState({ signing: true });
    else if (one) { if (['board', 'team', 'plans', 'git', 'check', 'setup'].includes(id) && !app.state.user) app.signIn('Google', true); app.fresh(); app.setState({ signing: false, name: one.name }); app.push({ me: true, text: one.ask }); AP.think(app, one.ask); if (AP.panels[id] && !['run', 'log'].includes(id) && app.state.panel !== id) app.show(id, {}, true); }
  });
  ReactDOM.createRoot(document.getElementById('app')).render(html`<${App} />`);
}
