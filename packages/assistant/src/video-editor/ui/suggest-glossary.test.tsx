import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installEditorHost } from '../cutting-room/host/current';
import { SuggestPicker } from './SuggestPicker';

const OPTIONS = [{ value: 'oak', label: 'Oak' }];

let host: HTMLDivElement;
let root: Root;

function GlossaryProbe({ term }: Readonly<{ term?: string }>): JSX.Element {
  return <span data-testid="glossary-probe">{term}</span>;
}

function showPicker(): void {
  act(() => root.render(<SuggestPicker label="Wood" options={OPTIONS} value="oak" onChange={() => undefined} testId="wood" glossary="veneer" />));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('suggest picker glossary slot', () => {
  it('renders without a glossary button when the host has no help', () => {
    installEditorHost({ name: 'test' });
    showPicker();
    expect(host.querySelector('[data-testid="wood-root"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="glossary-probe"]')).toBeNull();
  });

  it('renders the host glossary with the term', () => {
    installEditorHost({ name: 'test', help: { Glossary: GlossaryProbe } });
    showPicker();
    expect(host.querySelector('[data-testid="glossary-probe"]')?.textContent).toBe('veneer');
  });
});
