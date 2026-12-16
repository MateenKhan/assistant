import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installEditorHost } from '../cutting-room/host/current';
import { HostColourPicker } from './DefaultColourPicker';

let host: HTMLDivElement;
let root: Root;

function PickerProbe({ value }: Readonly<{ value: string }>): JSX.Element {
  return <span data-testid="picker-probe">{value}</span>;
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

describe('colour picker slot', () => {
  it('uses the default picker when the host gives none', () => {
    installEditorHost({ name: 'test' });
    act(() => root.render(<HostColourPicker value="#336699" onChange={() => undefined} />));
    expect(host.querySelector('[data-testid="colour-picker-area"]')).not.toBeNull();
    expect((host.querySelector('[data-testid="colour-picker-hex"]') as HTMLInputElement).value.toLowerCase()).toBe('#336699');
  });

  it('uses the host picker when given', () => {
    installEditorHost({ name: 'test', colourPicker: PickerProbe });
    act(() => root.render(<HostColourPicker value="#112233" onChange={() => undefined} />));
    expect(host.querySelector('[data-testid="picker-probe"]')?.textContent).toBe('#112233');
    expect(host.querySelector('[data-testid="colour-picker-area"]')).toBeNull();
  });
});
