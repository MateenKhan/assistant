import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

describe('library styles', () => {
  it('never sets variables on the host page root', () => {
    expect(css).not.toMatch(/:root/);
    expect(css).not.toMatch(/(^|[\s,}])(html|body)\s*[{,[:]/);
  });

  it('carries the colour variables on the panel scope element', () => {
    expect(css).toMatch(/\.assistant-root\s*\{[^}]*--assistant-panel:/);
  });
});
