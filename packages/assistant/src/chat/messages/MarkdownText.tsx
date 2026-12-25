import Markdown, { type MarkdownToJSX } from 'markdown-to-jsx';
import { Children, isValidElement, memo, type ReactNode } from 'react';
import { CodeBlock } from './CodeBlock';
import { useMessageSettings } from './message-list-settings';
import type { AnswerAllows } from './message-types';
import { SafeImageLink, SafeLink } from './SafeLink';

type CodeChildProps = {
  className?: string;
  children?: ReactNode;
};

type WithChildren = { children?: ReactNode };

const LANGUAGE_CLASS = /(?:^|\s)(?:lang|language)-(\S+)/;

const CELL_GAP = ' · ';

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return isValidElement<WithChildren>(node) ? textOf(node.props.children) : '';
}

function fenceSource(children: ReactNode): { source: string; tag: string } {
  const code = isValidElement<CodeChildProps>(children) ? children : null;
  const tag = LANGUAGE_CLASS.exec(code?.props.className ?? '')?.[1] ?? '';
  return { source: textOf(code ? code.props.children : children), tag };
}

function CodeFence({ children }: WithChildren) {
  const { source, tag } = fenceSource(children);
  return <CodeBlock source={source} tag={tag} />;
}

function PlainFence({ children }: WithChildren) {
  return (
    <p className="assistant-prose" data-testid="markdown-plain-code">
      {fenceSource(children).source.replace(/\n+$/, '')}
    </p>
  );
}

function PlainSpan({ children }: WithChildren) {
  return <span>{children}</span>;
}

function Nothing() {
  return null;
}

function ScrollTable({ children }: WithChildren) {
  return (
    <div className="assistant-md-table" data-testid="markdown-table">
      <table>{children}</table>
    </div>
  );
}

function rowsOf(node: ReactNode): string[] {
  const rows: string[] = [];
  Children.forEach(node, (child) => {
    if (!isValidElement<WithChildren>(child)) return;
    if (child.type === 'tr') rows.push(Children.map(child.props.children, textOf)?.join(CELL_GAP) ?? '');
    else rows.push(...rowsOf(child.props.children));
  });
  return rows;
}

function PlainTable({ children }: WithChildren) {
  return (
    <p className="assistant-prose" data-testid="markdown-plain-table">
      {rowsOf(children).join('\n')}
    </p>
  );
}

function PlainList({ children }: WithChildren) {
  return <div data-testid="markdown-plain-list">{children}</div>;
}

function PlainItem({ children }: WithChildren) {
  return <p>{children}</p>;
}

function optionsFor(allows: AnswerAllows): MarkdownToJSX.Options {
  const plainList = { ul: { component: PlainList }, ol: { component: PlainList }, li: { component: PlainItem } };
  return {
    disableParsingRawHTML: true,
    forceBlock: true,
    overrides: {
      pre: { component: allows.code ? CodeFence : PlainFence },
      ...(allows.code ? {} : { code: { component: PlainSpan } }),
      a: { component: allows.links ? SafeLink : PlainSpan },
      img: { component: allows.images ? SafeImageLink : Nothing },
      table: { component: allows.tables ? ScrollTable : PlainTable },
      ...(allows.lists ? {} : plainList),
    },
  };
}

const OPTIONS = new WeakMap<AnswerAllows, MarkdownToJSX.Options>();

function cachedOptions(allows: AnswerAllows): MarkdownToJSX.Options {
  const known = OPTIONS.get(allows);
  if (known) return known;
  const made = optionsFor(allows);
  OPTIONS.set(allows, made);
  return made;
}

export type MarkdownTextProps = {
  text: string;
};

export const MarkdownText = memo(function MarkdownText({ text }: MarkdownTextProps) {
  const { answerAllows } = useMessageSettings();
  return (
    <div className="assistant-md" dir="auto" data-testid="markdown">
      <Markdown options={cachedOptions(answerAllows)}>{text}</Markdown>
    </div>
  );
});
