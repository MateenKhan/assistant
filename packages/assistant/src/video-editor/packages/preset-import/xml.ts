/** A small XML reader for preset files: elements, attributes and text. Works in the browser and in Node checks. */

export type XmlNode = {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
};

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(raw: string): string {
  return raw.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name] ?? whole;
  });
}

const ATTRIBUTE = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

function attrsOf(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(ATTRIBUTE)) attrs[match[1]] = decode(match[3] ?? match[4] ?? '');
  return attrs;
}

/** Reads a whole document. Throws on text that is not XML. */
export function readXml(source: string): XmlNode {
  const root: XmlNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let at = 0;
  while (at < source.length) {
    const open = source.indexOf('<', at);
    const textEnd = open < 0 ? source.length : open;
    if (textEnd > at) stack[stack.length - 1].text += decode(source.slice(at, textEnd));
    if (open < 0) break;
    if (source.startsWith('<!--', open)) {
      const end = source.indexOf('-->', open);
      at = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', open)) {
      const end = source.indexOf(']]>', open);
      stack[stack.length - 1].text += source.slice(open + 9, end < 0 ? source.length : end);
      at = end < 0 ? source.length : end + 3;
      continue;
    }
    const close = source.indexOf('>', open);
    if (close < 0) throw new Error('Not XML: a tag is never closed.');
    const inner = source.slice(open + 1, close);
    at = close + 1;
    if (inner[0] === '?' || inner[0] === '!') continue;
    if (inner[0] === '/') {
      const name = inner.slice(1).trim();
      while (stack.length > 1) {
        const node = stack.pop();
        if (node?.tag === name) break;
      }
      continue;
    }
    const selfClosing = inner.endsWith('/');
    const body = selfClosing ? inner.slice(0, -1) : inner;
    const space = body.search(/\s/);
    const tag = space < 0 ? body : body.slice(0, space);
    const node: XmlNode = { tag, attrs: space < 0 ? {} : attrsOf(body.slice(space)), children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

export function child(node: XmlNode | undefined, tag: string): XmlNode | undefined {
  return node?.children.find((each) => each.tag === tag);
}

export function textOf(node: XmlNode | undefined, tag: string): string | undefined {
  const found = child(node, tag);
  return found ? found.text.trim() : undefined;
}

export function* walk(node: XmlNode): Generator<XmlNode> {
  yield node;
  for (const each of node.children) yield* walk(each);
}
