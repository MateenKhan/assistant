import Markdown, { type MarkdownToJSX } from 'markdown-to-jsx';
import { isValidElement, memo, type ReactNode } from 'react';
import { CodeBlock } from './CodeBlock';
import { SafeImageLink, SafeLink } from './SafeLink';

type CodeChildProps = {
  className?: string;
  children?: ReactNode;
};

const LANGUAGE_CLASS = /(?:^|\s)(?:lang|language)-(\S+)/;

function CodeFence({ children }: { children?: ReactNode }) {
  const code = isValidElement<CodeChildProps>(children) ? children : null;
  const tag = LANGUAGE_CLASS.exec(code?.props.className ?? '')?.[1] ?? '';
  const inner = code ? code.props.children : children;
  const source = typeof inner === 'string' ? inner : Array.isArray(inner) ? inner.join('') : String(inner ?? '');
  return <CodeBlock source={source} tag={tag} />;
}

function ScrollTable({ children }: { children?: ReactNode }) {
  return (
    <div className="assistant-md-table" data-testid="markdown-table">
      <table>{children}</table>
    </div>
  );
}

const OPTIONS: MarkdownToJSX.Options = {
  disableParsingRawHTML: true,
  forceBlock: true,
  overrides: {
    pre: { component: CodeFence },
    a: { component: SafeLink },
    img: { component: SafeImageLink },
    table: { component: ScrollTable },
  },
};

export type MarkdownTextProps = {
  text: string;
};

export const MarkdownText = memo(function MarkdownText({ text }: MarkdownTextProps) {
  return (
    <div className="assistant-md" data-testid="markdown">
      <Markdown options={OPTIONS}>{text}</Markdown>
    </div>
  );
});
