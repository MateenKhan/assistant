import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EDITOR_ROOT_CLASS } from './editor-root';
import { mountVideoEditor } from './VideoEditor';

const editorCss = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'styles', 'global.css'), 'utf8');

class QuietObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const HOST_CSS = 'body { margin: 13px; font-family: Georgia, serif; } h1 { margin: 21px; }';
const ROOT_PREFIX = new RegExp(`^(:where\\(\\.${EDITOR_ROOT_CLASS}\\)|\\.${EDITOR_ROOT_CLASS}\\b|:root\\[[^\\]]+\\] \\.${EDITOR_ROOT_CLASS}\\b)`);

function topLevelParts(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const char of text) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth === 0 && (char === ',' || char === '\n')) {
      parts.push(part);
      part = '';
    } else part += char;
  }
  return [...parts, part];
}

function selectorsOf(css: string): string[] {
  const bare = css.replace(/@media[^{]+\{/g, '').replace(/\{[^{}]*\}/g, '\n');
  return topLevelParts(bare)
    .map((selector) => selector.trim())
    .filter((selector) => selector.length > 0 && selector !== '}');
}

function addStyle(text: string): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = text;
  document.head.append(style);
  return style;
}

describe('the editor stylesheet leaves the host page alone', () => {
  let styles: HTMLStyleElement[] = [];

  beforeEach(() => {
    styles = [addStyle(HOST_CSS)];
    vi.stubGlobal('ResizeObserver', QuietObserver);
  });

  afterEach(async () => {
    await vi.dynamicImportSettled();
    for (const style of styles) style.remove();
    vi.unstubAllGlobals();
  });

  it('scopes every selector to the editor root', () => {
    const selectors = selectorsOf(editorCss);
    expect(selectors.length).toBeGreaterThan(5);
    expect(selectors.filter((selector) => !ROOT_PREFIX.test(selector))).toEqual([]);
  });

  it('keeps the host body font and margin after the editor mounts', () => {
    const before = getComputedStyle(document.body);
    const font = before.fontFamily;
    const margin = before.marginTop;
    const heading = document.createElement('h1');
    document.body.append(heading);
    const headingMargin = getComputedStyle(heading).marginTop;
    const element = document.createElement('div');
    document.body.append(element);
    styles.push(addStyle(editorCss));
    let unmount = (): void => {};
    act(() => {
      unmount = mountVideoEditor(element);
    });
    expect(element.querySelector(`.${EDITOR_ROOT_CLASS}`)).not.toBeNull();
    expect(getComputedStyle(document.body).fontFamily).toBe(font);
    expect(getComputedStyle(document.body).marginTop).toBe(margin);
    expect(getComputedStyle(heading).marginTop).toBe(headingMargin);
    expect(margin).toBe('13px');
    act(() => unmount());
    expect(element.childElementCount).toBe(0);
    heading.remove();
    element.remove();
  });
});
