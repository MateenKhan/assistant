import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { ColourRole, ThemeMode } from '../config/assistant-config';
import { languageMarks, useLanguages } from '../language/language-context';
import { applyTheme } from './apply-theme';
import './theme.css';

export type ThemeScopeProps = {
  'data-testid': string;
  mode?: ThemeMode;
  colours?: Partial<Record<ColourRole, string>>;
  className?: string;
  children?: ReactNode;
};

export function ThemeScope({ mode = 'auto', colours, className, children, 'data-testid': testId }: ThemeScopeProps) {
  const languages = useLanguages();
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return undefined;
    return applyTheme(root.current, { mode, colours });
  }, [mode, colours]);
  return (
    <div ref={root} className={className ? `assistant-root ${className}` : 'assistant-root'} data-testid={testId} {...languageMarks(languages)}>
      {children}
    </div>
  );
}
