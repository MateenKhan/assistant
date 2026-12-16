import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { IconButton, type IconButtonProps } from './IconButton';
import { ICON_NAMES, ICON_PATHS } from './icon-paths';
import { Picker } from './Picker';
import { filterOptions } from './picker-filter';
import { Toggle } from './Toggle';

type IsRequired<T, K extends keyof T> = Record<string, never> extends Pick<T, K> ? false : true;

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
];

let host: HTMLDivElement;
let root: Root;

const byTestId = (id: string): HTMLElement | null => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = byTestId(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function typeInto(input: HTMLInputElement, text: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function fire(element: HTMLElement, type: string, init: KeyboardEventInit = {}): void {
  const event = type.startsWith('key')
    ? new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
    : new MouseEvent(type, { bubbles: true, cancelable: true });
  element.dispatchEvent(event);
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('IconButton', () => {
  it('cannot be written without an aria-label or a data-testid', () => {
    expectTypeOf<IsRequired<IconButtonProps, 'aria-label'>>().toEqualTypeOf<true>();
    expectTypeOf<IsRequired<IconButtonProps, 'data-testid'>>().toEqualTypeOf<true>();
    expectTypeOf<{ icon: 'send'; 'data-testid': string }>().not.toExtend<IconButtonProps>();
    expectTypeOf<{ icon: 'send'; 'aria-label': string }>().not.toExtend<IconButtonProps>();
  });

  it('renders its testid and label, no text, and presses', () => {
    const onPress = vi.fn();
    act(() => root.render(<IconButton icon="send" aria-label="Send" data-testid="send" onPress={onPress} />));
    const button = must('send');
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('aria-label')).toBe('Send');
    expect(button.textContent).toBe('');
    act(() => button.click());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the pressed state', () => {
    act(() => root.render(<IconButton icon="mute" aria-label="Mute" data-testid="mute" pressed />));
    expect(must('mute').getAttribute('aria-pressed')).toBe('true');
  });

  it('does nothing when disabled and gives the reason as its tooltip', () => {
    const onPress = vi.fn();
    act(() =>
      root.render(
        <IconButton icon="send" aria-label="Send" data-testid="send" disabledReason="Type a message first" onPress={onPress} />,
      ),
    );
    const button = must('send');
    act(() => button.click());
    expect(onPress).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    const tip = must('send-tip');
    expect(tip.textContent).toBe('Type a message first');
    expect(button.getAttribute('aria-describedby')).toBe(tip.id);
    expect(tip.hidden).toBe(true);
    act(() => button.focus());
    expect(tip.hidden).toBe(false);
  });
});

describe('Icon', () => {
  it('has about 35 icons, each drawn in currentColor', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(35);
    for (const name of ICON_NAMES) expect(ICON_PATHS[name].main.length).toBeGreaterThan(0);
    act(() => root.render(<Icon name="crown" />));
    expect(host.querySelector('svg')?.getAttribute('stroke')).toBe('currentColor');
  });

  it('takes its second colour from a colour role variable', () => {
    act(() => root.render(<Icon name="crown" secondRole="waiting" />));
    const svg = host.querySelector('svg') as SVGSVGElement;
    expect(svg.style.getPropertyValue('--assistant-icon-second')).toBe('var(--assistant-waiting)');
    expect(svg.querySelectorAll('.assistant-icon-second').length).toBeGreaterThan(0);
  });
});

describe('Chip and Toggle', () => {
  it('a chip removes through an icon button named for the chip', () => {
    const onRemove = vi.fn();
    act(() => root.render(<Chip label="notes.txt" data-testid="chip" onRemove={onRemove} />));
    const remove = must('chip-remove');
    expect(remove.getAttribute('aria-label')).toBe('Remove notes.txt');
    act(() => remove.click());
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('a toggle flips its state', () => {
    function Holder() {
      const [on, setOn] = useState(false);
      return <Toggle aria-label="Read aloud" data-testid="toggle" checked={on} onChange={setOn} />;
    }
    act(() => root.render(<Holder />));
    const toggle = must('toggle');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    act(() => toggle.click());
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });
});

describe('Picker', () => {
  function renderPicker(onChange: (value: string) => void): HTMLInputElement {
    act(() =>
      root.render(<Picker aria-label="Fruit" data-testid="fruit" options={OPTIONS} value="cherry" onChange={onChange} />),
    );
    return must('fruit-input') as HTMLInputElement;
  }

  it('filters by what is typed', () => {
    expect(filterOptions(OPTIONS, 'AP').map((o) => o.value)).toEqual(['apple', 'apricot']);
    const input = renderPicker(vi.fn());
    act(() => input.focus());
    act(() => typeInto(input, 'ap'));
    expect(byTestId('fruit-option-apple')).not.toBeNull();
    expect(byTestId('fruit-option-apricot')).not.toBeNull();
    expect(byTestId('fruit-option-banana')).toBeNull();
    act(() => typeInto(input, 'zz'));
    expect(byTestId('fruit-empty')).not.toBeNull();
  });

  it('commits on pointer down, before any click', () => {
    const onChange = vi.fn();
    const input = renderPicker(onChange);
    act(() => input.focus());
    act(() => typeInto(input, 'ban'));
    act(() => fire(must('fruit-option-banana'), 'pointerdown'));
    expect(onChange).toHaveBeenCalledWith('banana');
    expect(byTestId('fruit-list')).toBeNull();
  });

  it('chooses by keyboard', () => {
    const onChange = vi.fn();
    const input = renderPicker(onChange);
    act(() => input.focus());
    act(() => typeInto(input, 'a'));
    act(() => fire(input, 'keydown', { key: 'ArrowDown' }));
    act(() => fire(input, 'keydown', { key: 'Enter' }));
    expect(onChange).toHaveBeenCalledWith(filterOptions(OPTIONS, 'a')[1]?.value);
  });
});
