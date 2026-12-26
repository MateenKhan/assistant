import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';
import { useUiWords } from './use-ui-words';
import { filterOptions, stepIndex, type PickerOption } from './picker-filter';
import './ui.css';

export type PickerProps = {
  'aria-label': string;
  'data-testid': string;
  options: readonly PickerOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  typing?: boolean;
};

export function Picker({
  'aria-label': label,
  'data-testid': testId,
  options,
  value,
  onChange,
  placeholder,
  typing = true,
}: PickerProps) {
  const words = useUiWords();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value);
  const shown = useMemo(() => filterOptions(options, query), [options, query]);

  const close = (): void => {
    setOpen(false);
    setQuery('');
  };
  const commit = (option: PickerOption): void => {
    onChange(option.value);
    close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive(stepIndex(active, event.key === 'ArrowDown' ? 1 : -1, shown.length));
      return;
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const option = shown[active];
      if (option) commit(option);
      return;
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  return (
    <div className="assistant-picker" data-testid={testId}>
      <input
        className="assistant-picker-input"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        data-testid={`${testId}-input`}
        readOnly={!typing}
        inputMode={typing ? undefined : 'none'}
        value={open && typing ? query : (selected?.label ?? '')}
        placeholder={selected?.label ?? placeholder}
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onClick={() => setOpen(true)}
        onBlur={close}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <span className="assistant-picker-chevron">
        <Icon name="chevron" size={16} />
      </span>
      {open ? (
        <ul
          className="assistant-picker-list"
          role="listbox"
          id={listId}
          aria-label={label}
          data-testid={`${testId}-list`}
          onMouseDown={(event) => event.preventDefault()}
        >
          {shown.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              className="assistant-picker-option"
              aria-selected={option.value === value}
              data-active={index === active}
              data-testid={`${testId}-option-${option.value}`}
              onPointerEnter={() => setActive(index)}
              onPointerDown={(event) => {
                if (event.pointerType === 'touch') return;
                event.preventDefault();
                commit(option);
              }}
              onClick={() => commit(option)}
            >
              {option.label}
            </li>
          ))}
          {shown.length === 0 ? (
            <li className="assistant-picker-empty" data-testid={`${testId}-empty`}>
              {words.say('ui.no-match')}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
