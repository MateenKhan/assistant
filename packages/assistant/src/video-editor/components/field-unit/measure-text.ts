const COPIED_FONT_PROPERTIES = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-stretch',
  'font-variant-numeric',
  'font-feature-settings',
  'letter-spacing',
] as const;

let ruler: HTMLSpanElement | null = null;

function theRuler(): HTMLSpanElement {
  if (ruler?.isConnected) return ruler;
  ruler = document.createElement('span');
  ruler.setAttribute('aria-hidden', 'true');
  Object.assign(ruler.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre', left: '0', top: '0', pointerEvents: 'none' });
  document.body.append(ruler);
  return ruler;
}

export function textWidth(text: string, style: CSSStyleDeclaration): number {
  if (text === '') return 0;
  const span = theRuler();
  for (const property of COPIED_FONT_PROPERTIES) span.style.setProperty(property, style.getPropertyValue(property));
  span.textContent = text;
  return span.getBoundingClientRect().width;
}
