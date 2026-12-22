import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

export type RenameFieldProps = {
  name: string;
  label: string;
  onDone: (name: string | null) => void;
  'data-testid': string;
};

export function RenameField({ name, label, onDone, 'data-testid': testId }: RenameFieldProps) {
  const [value, setValue] = useState(name);
  const field = useRef<HTMLInputElement>(null);
  const settled = useRef(false);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const finish = (next: string | null): void => {
    if (settled.current) return;
    settled.current = true;
    const trimmed = next?.trim() ?? '';
    onDone(next === null || trimmed === name ? null : trimmed);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(null);
    }
  };
  return (
    <input
      ref={field}
      className="assistant-window-rename"
      aria-label={label}
      data-testid={testId}
      value={value}
      maxLength={60}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(value)}
    />
  );
}
