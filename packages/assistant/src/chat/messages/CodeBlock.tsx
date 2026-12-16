import { useMemo, useState } from 'react';
import { IconButton } from '../../ui/IconButton';
import { findCodeLanguage } from './code-languages';
import { CopyButton } from './CopyButton';
import { highlight } from './highlight';
import { useMessageSettings } from './message-list-settings';

export type CodeBlockProps = {
  source: string;
  tag: string;
};

export function countLines(text: string): number {
  let lines = 1;
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) lines += 1;
  return lines;
}

export function firstLines(text: string, count: number): string {
  let at = -1;
  for (let line = 0; line < count; line += 1) {
    at = text.indexOf('\n', at + 1);
    if (at === -1) return text;
  }
  return text.slice(0, at);
}

export function CodeBlock({ source, tag }: CodeBlockProps) {
  const settings = useMessageSettings();
  const { labels } = settings;
  const language = findCodeLanguage(tag);
  const coloured = language && settings.codeLanguages.includes(language.id) ? language : undefined;
  const formatter = settings.formatters[language?.id ?? tag.trim().toLowerCase()];
  const [wrap, setWrap] = useState(settings.codeWrap);
  const [open, setOpen] = useState(false);
  const [formatted, setFormatted] = useState<string | null>(null);
  const shown = (formatted ?? source).replace(/\n$/, '');
  const lines = useMemo(() => countLines(shown), [shown]);
  const folds = lines > settings.codeFoldLines;
  const visible = folds && !open ? firstLines(shown, settings.codeFoldLines) : shown;
  const tokens = useMemo(() => highlight(visible, coloured?.grammar ?? null), [visible, coloured]);
  const format = (): void => {
    if (!formatter) return;
    formatter(shown).then(setFormatted, () => setFormatted(null));
  };
  return (
    <figure
      className="assistant-code"
      data-testid="code-block"
      data-wrap={wrap ? 'on' : 'off'}
      data-folded={folds && !open ? 'true' : 'false'}
      data-language={language?.id ?? tag}
    >
      <figcaption className="assistant-code-head">
        <span className="assistant-code-label" data-testid="code-label">
          {language?.label ?? (tag || labels.plainText)}
        </span>
        <span className="assistant-code-tools">
          {formatter ? (
            <IconButton icon="format" size="small" aria-label={labels.format} data-testid="code-format" onPress={format} />
          ) : null}
          <IconButton
            icon="wrap"
            size="small"
            aria-label={labels.wrap}
            data-testid="code-wrap"
            pressed={wrap}
            onPress={() => setWrap(!wrap)}
          />
          <CopyButton aria-label={labels.copyCode} data-testid="code-copy" text={() => shown} />
        </span>
      </figcaption>
      <pre className="assistant-code-body" data-testid="code-body">
        <code>
          {tokens.map((token, index) => (
            <span key={index} className={`assistant-code-${token.role}`}>
              {token.text}
            </span>
          ))}
        </code>
      </pre>
      {folds ? (
        <div className="assistant-code-fold">
          <span className="assistant-quiet" data-testid="code-line-count">
            {labels.lineCount(lines)}
          </span>
          <IconButton
            icon="chevron"
            size="small"
            pressed={open}
            aria-label={open ? labels.showLess : labels.showAll(lines)}
            data-testid="code-fold"
            onPress={() => setOpen(!open)}
          />
        </div>
      ) : null}
    </figure>
  );
}
