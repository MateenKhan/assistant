window.AP = { logic: {}, views: {}, live: {} };
{
  const names = { class: 'className', for: 'htmlFor' };
  const styles = new Map();
  const camel = (name) => (name.startsWith('--') || name.startsWith('aria-') || name.startsWith('data-') ? name : name.replace(/-([a-z])/g, (_, one) => one.toUpperCase()));
  const css = (text) => {
    if (typeof text !== 'string') return text;
    if (styles.has(text)) return styles.get(text);
    const made = {};
    for (const part of text.split(/;(?![^(]*\))/)) {
      const at = part.indexOf(':');
      if (at > 0) made[camel(part.slice(0, at).trim())] = part.slice(at + 1).trim();
    }
    if (styles.size > 4000) styles.clear();
    styles.set(text, made);
    return made;
  };
  const props = (given) => {
    if (!given) return given;
    const made = {};
    for (const [name, value] of Object.entries(given)) made[names[name] || camel(name)] = name === 'style' ? css(value) : value;
    return made;
  };
  AP.h = (type, given, ...kids) => React.createElement(type, typeof type === 'string' ? props(given) : given, ...kids);
  AP.html = htm.bind(AP.h);

  AP.Logic = class {
    constructor(given) { this.props = given || {}; this.state = {}; this.subs = new Set(); }
    setState(next, done) {
      const add = typeof next === 'function' ? next(this.state, this.props) : next;
      if (add) { this.state = { ...this.state, ...add }; this.forceUpdate(); }
      if (done) done();
    }
    forceUpdate() { for (const one of [...this.subs]) one(); }
    watch(one) { this.subs.add(one); return () => this.subs.delete(one); }
  };
  AP.use = (logic) => {
    const [, draw] = React.useReducer((n) => n + 1, 0);
    React.useLayoutEffect(() => logic.watch(draw), [logic]);
    return logic.state;
  };

  const find = (scope, path) => {
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce((from, key) => (from === undefined || from === null ? undefined : from[key]), scope);
  };
  const fill = (text) => {
    const whole = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/.exec(text);
    if (whole) return (scope) => find(scope, whole[1]);
    if (!text.includes('{{')) return () => text;
    const parts = text.split(/\{\{\s*([^{}]+?)\s*\}\}/);
    return (scope) => parts.map((part, i) => (i % 2 ? find(scope, part) ?? '' : part)).join('');
  };
  const build = (node) => {
    if (node.nodeType === 3) {
      if (!node.data.trim() && node.data.includes('\n')) return null;
      const parts = node.data.split(/\{\{\s*([^{}]+?)\s*\}\}/);
      return (scope) => (parts.length === 1 ? node.data : parts.map((part, i) => (i % 2 ? find(scope, part) : part)));
    }
    if (node.nodeType !== 1) return null;
    const kids = [...node.childNodes].map(build).filter(Boolean);
    const inside = (scope) => kids.map((kid, i) => { const made = kid(scope); return React.isValidElement(made) && made.key === null ? React.cloneElement(made, { key: 'k' + i }) : Array.isArray(made) ? React.createElement(React.Fragment, { key: 'k' + i }, ...made) : made; });
    const tag = node.nodeName;
    if (tag === 'sc-if') { const test = fill(node.getAttribute('value')); return (scope) => (test(scope) ? React.createElement(React.Fragment, null, ...inside(scope)) : null); }
    if (tag === 'ap-slot') { const name = node.getAttribute('name'); return () => React.createElement(AP.slots[name]); }
    if (tag === 'sc-for') {
      const list = fill(node.getAttribute('list')); const name = node.getAttribute('as');
      return (scope) => React.createElement(React.Fragment, null, (list(scope) || []).map((item, i) => React.createElement(React.Fragment, { key: item && item.id !== undefined ? item.id : i }, ...inside({ ...scope, [name]: item, $index: i }))));
    }
    const given = [...node.attributes].filter((one) => !one.name.startsWith('hint-')).map((one) => [names[one.name] || camel(one.name), fill(one.value)]);
    const page = tag === 'a' && /^(\w+)\.dc\.html$/.exec(node.getAttribute('href') || '');
    return (scope) => {
      const made = {};
      for (const [name, value] of given) { const got = value(scope); made[name] = name === 'style' ? css(got) : got; }
      if (page) { made.href = '#'; made.onClick = (event) => { event.preventDefault(); AP.app.jump(page[1]); }; }
      return React.createElement(tag, made, ...(kids.length ? inside(scope) : []));
    };
  };
  const ready = new Map();
  AP.view = (name) => {
    if (!ready.has(name)) {
      const text = AP.views[name].replace(/<(input|br|img)\b((?:"[^"]*"|[^">])*?)\/?>/g, '<$1$2/>').replace(/<input hidden/g, '<input hidden="hidden"').replace(/&nbsp;/g, '\u00a0').replace(/&(?!#?\w+;)/g, '&amp;');
      const read = new DOMParser().parseFromString('<r>' + text + '</r>', 'application/xml');
      if (read.querySelector('parsererror')) throw new Error(name + ': ' + read.querySelector('parsererror').textContent);
      const parts = [...read.documentElement.childNodes].map(build).filter(Boolean);
      ready.set(name, (scope) => React.createElement(React.Fragment, null, ...parts.map((part) => part(scope))));
    }
    return ready.get(name);
  };
  AP.Live = ({ logic, view, more }) => {
    AP.use(logic);
    React.useEffect(() => { if (!logic.started) { logic.started = true; if (logic.componentDidMount) logic.componentDidMount(); } }, [logic]);
    React.useEffect(() => { if (logic.componentDidUpdate) logic.componentDidUpdate(); });
    const vals = logic.renderVals();
    return AP.view(view)(more ? { ...vals, ...more(vals) } : vals);
  };
  AP.Icon = ({ name, size = 19 }) => React.createElement('svg', { 'aria-hidden': true, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', style: { flex: 'none' }, dangerouslySetInnerHTML: { __html: AP.icons[name] || '' } });
}
