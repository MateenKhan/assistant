import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, MatchDecorator, ViewPlugin } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, redo, undo } from '@codemirror/commands';
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from '@codemirror/search';

type CodeEditorProps = {
  value: string;
  label: string;
  onChange: (text: string) => void;
  format?: (text: string) => string;
  highlight?: RegExp;
};

function markNames(regexp: RegExp) {
  const match = new MatchDecorator({ regexp, decoration: Decoration.mark({ class: 'assistant-code-name' }) });
  return ViewPlugin.define(view => ({
    marks: match.createDeco(view),
    update(change) { this.marks = match.updateDeco(change, this.marks); },
  }), { decorations: instance => instance.marks });
}

export function CodeEditor({ value, label, onChange, format, highlight }: CodeEditorProps) {
  const mount = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const initial = useRef(value);
  const action = useRef({ onChange, format });
  action.current = { onChange, format };

  useEffect(() => {
    if (!mount.current) return;
    const view = new EditorView({
      parent: mount.current,
      doc: initial.current,
      extensions: [
        lineNumbers(), history(), search({ top: true }), highlightSelectionMatches(), EditorView.lineWrapping,
        highlight ? markNames(highlight) : [],
        EditorState.tabSize.of(2),
        EditorView.contentAttributes.of({
          'aria-label': label, 'data-testid': 'code-content', spellcheck: 'false',
          autocorrect: 'off', autocapitalize: 'off', autocomplete: 'off',
        }),
        keymap.of([
          { key: 'Mod-h', run: openSearchPanel },
          { key: 'Alt-Shift-f', run: formatDocument },
          ...searchKeymap, ...historyKeymap, ...defaultKeymap,
        ]),
        EditorView.updateListener.of(update => {
          if (update.docChanged) action.current.onChange(update.state.doc.toString());
        }),
      ],
    });
    editor.current = view;
    return () => {
      view.destroy();
      editor.current = null;
    };
  }, [label, highlight]);

  useEffect(() => {
    initial.current = value;
    const view = editor.current;
    if (view && value !== view.state.doc.toString()) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
  }, [value]);

  function formatDocument(view: EditorView) {
    if (!action.current.format) return false;
    const text = view.state.doc.toString();
    const formatted = action.current.format(text);
    if (formatted !== text) view.dispatch({ changes: { from: 0, to: text.length, insert: formatted } });
    return true;
  }

  return (
    <div className="assistant-code">
      <header>
        <strong>{label}</strong>
        <button type="button" data-testid="code-find" aria-label="Find and replace" title="Find and replace (Ctrl+F)" onClick={() => editor.current && openSearchPanel(editor.current)}>⌕</button>
        {format && <button type="button" data-testid="code-format" aria-label="Format file" title="Format file (Alt+Shift+F)" onClick={() => editor.current && formatDocument(editor.current)}>≡</button>}
        <button type="button" data-testid="code-undo" aria-label="Undo" title="Undo" onClick={() => editor.current && undo(editor.current)}>↶</button>
        <button type="button" data-testid="code-redo" aria-label="Redo" title="Redo" onClick={() => editor.current && redo(editor.current)}>↷</button>
      </header>
      <div ref={mount} />
    </div>
  );
}
